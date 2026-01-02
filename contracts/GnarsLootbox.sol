// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC721/utils/ERC721Holder.sol";
import "./interfaces/IGnarsLootbox.sol";

/// @title GnarsLootbox
/// @notice A lootbox contract that distributes ERC20 and ERC721 prizes
/// @dev Uses block.prevrandao for randomness - suitable for low/medium value prizes
contract GnarsLootbox is
    IGnarsLootbox,
    Ownable,
    ReentrancyGuard,
    Pausable,
    ERC721Holder
{
    using SafeERC20 for IERC20;

    // ============ CONSTANTS ============

    uint16 public constant MAX_PROBABILITY = 10000; // 100% in basis points
    uint8 public constant MAX_TIERS = 10;
    uint8 public constant MAX_PRIZES_PER_OPEN = 5;

    // ============ IMMUTABLES ============

    IERC20 public immutable usdc;

    // ============ STATE VARIABLES ============

    // Prices (packed into single slot)
    uint128 public ethPrice;
    uint128 public usdcPrice;

    // Counters
    uint256 public totalOpened;
    uint256 public erc20PrizeCount;
    uint256 public erc721PrizeCount;
    uint8 public tierCount;

    // Sale state
    bool public saleActive;

    // Mappings
    mapping(uint8 => PrizeTier) public tiers;
    mapping(uint256 => ERC20Prize) public erc20Prizes;
    mapping(uint256 => ERC721Prize) public erc721Prizes;
    mapping(uint8 => uint256[]) public tierToErc20Prizes;
    mapping(uint8 => uint256[]) public tierToErc721Prizes;
    mapping(address => uint256) public userOpenCount;

    // ============ CONSTRUCTOR ============

    /// @notice Initialize the lootbox contract
    /// @param _usdc Address of the USDC token contract
    /// @param _owner Address of the contract owner
    constructor(address _usdc, address _owner) Ownable(_owner) {
        if (_usdc == address(0)) revert ZeroAddress();
        usdc = IERC20(_usdc);
    }

    // ============ USER FUNCTIONS ============

    /// @inheritdoc IGnarsLootbox
    function openWithETH()
        external
        payable
        nonReentrant
        whenNotPaused
        returns (AwardedPrize[] memory prizes)
    {
        if (!saleActive) revert SaleNotActive();
        if (msg.value < ethPrice) revert InsufficientPayment();

        prizes = _openLootbox(msg.sender);

        // Refund excess ETH
        if (msg.value > ethPrice) {
            uint256 refund = msg.value - ethPrice;
            (bool success, ) = msg.sender.call{value: refund}("");
            if (!success) revert TransferFailed();
        }

        emit LootboxOpened(
            msg.sender,
            totalOpened,
            PaymentType.ETH,
            ethPrice
        );
    }

    /// @inheritdoc IGnarsLootbox
    function openWithUSDC()
        external
        nonReentrant
        whenNotPaused
        returns (AwardedPrize[] memory prizes)
    {
        if (!saleActive) revert SaleNotActive();

        usdc.safeTransferFrom(msg.sender, address(this), usdcPrice);

        prizes = _openLootbox(msg.sender);

        emit LootboxOpened(
            msg.sender,
            totalOpened,
            PaymentType.USDC,
            usdcPrice
        );
    }

    // ============ ADMIN FUNCTIONS ============

    /// @inheritdoc IGnarsLootbox
    function configureTier(
        uint8 tierIndex,
        uint16 probability,
        bool isGuaranteed
    ) external onlyOwner {
        if (tierIndex >= MAX_TIERS) revert InvalidTier();
        if (probability > MAX_PROBABILITY) revert InvalidProbability();

        // If guaranteed, probability must be MAX_PROBABILITY
        if (isGuaranteed) {
            probability = MAX_PROBABILITY;
        }

        bool isNewTier = !tiers[tierIndex].exists;

        tiers[tierIndex] = PrizeTier({
            probability: probability,
            isGuaranteed: isGuaranteed,
            exists: true
        });

        if (isNewTier) {
            tierCount++;
        }

        emit TierConfigured(tierIndex, probability, isGuaranteed);
    }

    /// @inheritdoc IGnarsLootbox
    function setPrices(uint128 _ethPrice, uint128 _usdcPrice) external onlyOwner {
        if (_ethPrice == 0 || _usdcPrice == 0) revert ZeroPrice();
        ethPrice = _ethPrice;
        usdcPrice = _usdcPrice;
        emit PricesUpdated(_ethPrice, _usdcPrice);
    }

    /// @inheritdoc IGnarsLootbox
    function setSaleActive(bool active) external onlyOwner {
        saleActive = active;
    }

    /// @inheritdoc IGnarsLootbox
    function addERC20Prize(
        address token,
        uint96 amount,
        uint8 tierIndex
    ) external onlyOwner {
        if (token == address(0)) revert ZeroAddress();
        if (!tiers[tierIndex].exists) revert InvalidTier();

        uint256 prizeId = erc20PrizeCount++;

        erc20Prizes[prizeId] = ERC20Prize({
            token: token,
            amount: amount,
            tierIndex: tierIndex,
            active: true
        });

        tierToErc20Prizes[tierIndex].push(prizeId);

        // Transfer tokens to contract
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);

        emit ERC20PrizeAdded(prizeId, token, amount, tierIndex);
    }

    /// @inheritdoc IGnarsLootbox
    function addERC20PrizeBatch(
        address token,
        uint96 amount,
        uint8 tierIndex,
        uint16 quantity
    ) external onlyOwner {
        if (token == address(0)) revert ZeroAddress();
        if (!tiers[tierIndex].exists) revert InvalidTier();

        uint256 totalAmount = uint256(amount) * quantity;
        IERC20(token).safeTransferFrom(msg.sender, address(this), totalAmount);

        for (uint16 i = 0; i < quantity; i++) {
            uint256 prizeId = erc20PrizeCount++;

            erc20Prizes[prizeId] = ERC20Prize({
                token: token,
                amount: amount,
                tierIndex: tierIndex,
                active: true
            });

            tierToErc20Prizes[tierIndex].push(prizeId);

            emit ERC20PrizeAdded(prizeId, token, amount, tierIndex);
        }
    }

    /// @inheritdoc IGnarsLootbox
    function addERC721Prize(
        address collection,
        uint256 tokenId,
        uint8 tierIndex
    ) external onlyOwner {
        if (collection == address(0)) revert ZeroAddress();
        if (!tiers[tierIndex].exists) revert InvalidTier();

        uint256 prizeId = erc721PrizeCount++;

        erc721Prizes[prizeId] = ERC721Prize({
            collection: collection,
            tokenId: tokenId,
            tierIndex: tierIndex,
            claimed: false
        });

        tierToErc721Prizes[tierIndex].push(prizeId);

        // Transfer NFT to contract
        IERC721(collection).safeTransferFrom(msg.sender, address(this), tokenId);

        emit ERC721PrizeAdded(prizeId, collection, tokenId, tierIndex);
    }

    /// @inheritdoc IGnarsLootbox
    function addERC721PrizeBatch(
        address collection,
        uint256[] calldata tokenIds,
        uint8 tierIndex
    ) external onlyOwner {
        if (collection == address(0)) revert ZeroAddress();
        if (!tiers[tierIndex].exists) revert InvalidTier();

        for (uint256 i = 0; i < tokenIds.length; i++) {
            uint256 prizeId = erc721PrizeCount++;

            erc721Prizes[prizeId] = ERC721Prize({
                collection: collection,
                tokenId: tokenIds[i],
                tierIndex: tierIndex,
                claimed: false
            });

            tierToErc721Prizes[tierIndex].push(prizeId);

            IERC721(collection).safeTransferFrom(
                msg.sender,
                address(this),
                tokenIds[i]
            );

            emit ERC721PrizeAdded(prizeId, collection, tokenIds[i], tierIndex);
        }
    }

    /// @inheritdoc IGnarsLootbox
    function withdrawETH(address to) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        uint256 balance = address(this).balance;
        (bool success, ) = to.call{value: balance}("");
        if (!success) revert TransferFailed();
        emit Withdrawal(address(0), to, balance);
    }

    /// @inheritdoc IGnarsLootbox
    function withdrawUSDC(address to) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        uint256 balance = usdc.balanceOf(address(this));
        usdc.safeTransfer(to, balance);
        emit Withdrawal(address(usdc), to, balance);
    }

    /// @inheritdoc IGnarsLootbox
    function emergencyWithdrawERC20(address token, address to) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        uint256 balance = IERC20(token).balanceOf(address(this));
        IERC20(token).safeTransfer(to, balance);
        emit Withdrawal(token, to, balance);
    }

    /// @inheritdoc IGnarsLootbox
    function emergencyWithdrawERC721(
        address collection,
        uint256 tokenId,
        address to
    ) external onlyOwner {
        if (to == address(0)) revert ZeroAddress();
        IERC721(collection).safeTransferFrom(address(this), to, tokenId);
        emit Withdrawal(collection, to, tokenId);
    }

    /// @notice Pause the contract
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice Unpause the contract
    function unpause() external onlyOwner {
        _unpause();
    }

    // ============ VIEW FUNCTIONS ============

    /// @inheritdoc IGnarsLootbox
    function getAvailableERC20Prizes(uint8 tierIndex) external view returns (uint256) {
        uint256 count = 0;
        uint256[] storage prizeIds = tierToErc20Prizes[tierIndex];
        for (uint256 i = 0; i < prizeIds.length; i++) {
            if (erc20Prizes[prizeIds[i]].active) {
                count++;
            }
        }
        return count;
    }

    /// @inheritdoc IGnarsLootbox
    function getAvailableERC721Prizes(uint8 tierIndex) external view returns (uint256) {
        uint256 count = 0;
        uint256[] storage prizeIds = tierToErc721Prizes[tierIndex];
        for (uint256 i = 0; i < prizeIds.length; i++) {
            if (!erc721Prizes[prizeIds[i]].claimed) {
                count++;
            }
        }
        return count;
    }

    /// @inheritdoc IGnarsLootbox
    function canOpen() external view returns (bool) {
        if (!saleActive) return false;

        // Check if at least one guaranteed tier has prizes
        for (uint8 i = 0; i < tierCount; i++) {
            if (tiers[i].exists && tiers[i].isGuaranteed) {
                if (_hasAvailablePrizes(i)) {
                    return true;
                }
            }
        }
        return false;
    }

    /// @inheritdoc IGnarsLootbox
    function getUserOpenCount(address user) external view returns (uint256) {
        return userOpenCount[user];
    }

    /// @inheritdoc IGnarsLootbox
    function getTier(uint8 tierIndex) external view returns (PrizeTier memory) {
        return tiers[tierIndex];
    }

    /// @inheritdoc IGnarsLootbox
    function getERC20Prize(uint256 prizeId) external view returns (ERC20Prize memory) {
        return erc20Prizes[prizeId];
    }

    /// @inheritdoc IGnarsLootbox
    function getERC721Prize(uint256 prizeId) external view returns (ERC721Prize memory) {
        return erc721Prizes[prizeId];
    }

    // ============ INTERNAL FUNCTIONS ============

    /// @notice Open a lootbox and distribute prizes
    /// @param user Address of the user opening the lootbox
    /// @return prizes Array of awarded prizes
    function _openLootbox(address user) internal returns (AwardedPrize[] memory) {
        totalOpened++;
        userOpenCount[user]++;

        // Generate randomness
        uint256 seed = _generateSeed(user);

        AwardedPrize[] memory tempPrizes = new AwardedPrize[](MAX_PRIZES_PER_OPEN);
        uint8 prizeCount = 0;

        // Process all tiers
        for (uint8 i = 0; i < MAX_TIERS && prizeCount < MAX_PRIZES_PER_OPEN; i++) {
            if (!tiers[i].exists) continue;

            bool shouldAward = false;

            if (tiers[i].isGuaranteed) {
                // Guaranteed tier always awards
                shouldAward = true;
            } else {
                // Roll for probability
                uint16 roll = uint16(seed % MAX_PROBABILITY);
                shouldAward = roll < tiers[i].probability;
            }

            if (shouldAward) {
                AwardedPrize memory prize = _selectAndAwardPrize(i, user, seed);
                if (prize.tokenAddress != address(0)) {
                    tempPrizes[prizeCount++] = prize;
                    emit PrizeAwarded(
                        user,
                        totalOpened,
                        prize.prizeType,
                        prize.tokenAddress,
                        prize.amountOrTokenId,
                        prize.tierIndex
                    );
                }
            }

            // Update seed for next tier
            seed = uint256(keccak256(abi.encodePacked(seed, i)));
        }

        // Trim array to actual size
        AwardedPrize[] memory prizes = new AwardedPrize[](prizeCount);
        for (uint8 i = 0; i < prizeCount; i++) {
            prizes[i] = tempPrizes[i];
        }

        return prizes;
    }

    /// @notice Generate a random seed
    /// @param user Address of the user
    /// @return Random seed
    function _generateSeed(address user) internal view returns (uint256) {
        return uint256(
            keccak256(
                abi.encodePacked(
                    block.prevrandao,
                    block.timestamp,
                    user,
                    userOpenCount[user],
                    block.number,
                    totalOpened
                )
            )
        );
    }

    /// @notice Select and award a prize from a tier
    /// @param tierIndex Tier to select from
    /// @param user User to award the prize to
    /// @param seed Random seed
    /// @return prize The awarded prize
    function _selectAndAwardPrize(
        uint8 tierIndex,
        address user,
        uint256 seed
    ) internal returns (AwardedPrize memory prize) {
        // Get available prizes for this tier
        uint256[] storage erc20Ids = tierToErc20Prizes[tierIndex];
        uint256[] storage erc721Ids = tierToErc721Prizes[tierIndex];

        // Count available prizes
        uint256 availableErc20 = 0;
        uint256 availableErc721 = 0;

        for (uint256 i = 0; i < erc20Ids.length; i++) {
            if (erc20Prizes[erc20Ids[i]].active) {
                availableErc20++;
            }
        }

        for (uint256 i = 0; i < erc721Ids.length; i++) {
            if (!erc721Prizes[erc721Ids[i]].claimed) {
                availableErc721++;
            }
        }

        uint256 totalAvailable = availableErc20 + availableErc721;
        if (totalAvailable == 0) {
            return prize; // Empty prize
        }

        // Select random prize
        uint256 selection = seed % totalAvailable;

        if (selection < availableErc20) {
            // Award ERC20 prize
            uint256 counter = 0;
            for (uint256 i = 0; i < erc20Ids.length; i++) {
                uint256 prizeId = erc20Ids[i];
                if (erc20Prizes[prizeId].active) {
                    if (counter == selection) {
                        ERC20Prize storage erc20Prize = erc20Prizes[prizeId];
                        erc20Prize.active = false;

                        // Transfer prize to user
                        IERC20(erc20Prize.token).safeTransfer(user, erc20Prize.amount);

                        return AwardedPrize({
                            prizeType: PrizeType.ERC20,
                            tokenAddress: erc20Prize.token,
                            amountOrTokenId: erc20Prize.amount,
                            tierIndex: tierIndex
                        });
                    }
                    counter++;
                }
            }
        } else {
            // Award ERC721 prize
            uint256 counter = 0;
            uint256 targetIndex = selection - availableErc20;
            for (uint256 i = 0; i < erc721Ids.length; i++) {
                uint256 prizeId = erc721Ids[i];
                if (!erc721Prizes[prizeId].claimed) {
                    if (counter == targetIndex) {
                        ERC721Prize storage erc721Prize = erc721Prizes[prizeId];
                        erc721Prize.claimed = true;

                        // Transfer NFT to user
                        IERC721(erc721Prize.collection).safeTransferFrom(
                            address(this),
                            user,
                            erc721Prize.tokenId
                        );

                        return AwardedPrize({
                            prizeType: PrizeType.ERC721,
                            tokenAddress: erc721Prize.collection,
                            amountOrTokenId: erc721Prize.tokenId,
                            tierIndex: tierIndex
                        });
                    }
                    counter++;
                }
            }
        }

        return prize;
    }

    /// @notice Check if a tier has available prizes
    /// @param tierIndex Tier to check
    /// @return True if tier has available prizes
    function _hasAvailablePrizes(uint8 tierIndex) internal view returns (bool) {
        uint256[] storage erc20Ids = tierToErc20Prizes[tierIndex];
        for (uint256 i = 0; i < erc20Ids.length; i++) {
            if (erc20Prizes[erc20Ids[i]].active) {
                return true;
            }
        }

        uint256[] storage erc721Ids = tierToErc721Prizes[tierIndex];
        for (uint256 i = 0; i < erc721Ids.length; i++) {
            if (!erc721Prizes[erc721Ids[i]].claimed) {
                return true;
            }
        }

        return false;
    }

    // ============ RECEIVE ============

    /// @notice Allow contract to receive ETH
    receive() external payable {}
}
