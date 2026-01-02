// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IGnarsLootbox {
    // ============ ENUMS ============

    enum PrizeType {
        ERC20,
        ERC721
    }

    enum PaymentType {
        ETH,
        USDC
    }

    // ============ STRUCTS ============

    struct PrizeTier {
        uint16 probability; // Basis points (0-10000, where 10000 = 100%)
        bool isGuaranteed; // If true, always awarded
        bool exists; // If tier is configured
    }

    struct ERC20Prize {
        address token;
        uint96 amount;
        uint8 tierIndex;
        bool active;
    }

    struct ERC721Prize {
        address collection;
        uint256 tokenId;
        uint8 tierIndex;
        bool claimed;
    }

    struct AwardedPrize {
        PrizeType prizeType;
        address tokenAddress;
        uint256 amountOrTokenId;
        uint8 tierIndex;
    }

    // ============ EVENTS ============

    event LootboxOpened(
        address indexed user,
        uint256 indexed openId,
        PaymentType paymentType,
        uint256 paymentAmount
    );

    event PrizeAwarded(
        address indexed user,
        uint256 indexed openId,
        PrizeType prizeType,
        address tokenAddress,
        uint256 amountOrTokenId,
        uint8 tierIndex
    );

    event TierConfigured(
        uint8 indexed tierIndex,
        uint16 probability,
        bool isGuaranteed
    );

    event ERC20PrizeAdded(
        uint256 indexed prizeId,
        address indexed token,
        uint96 amount,
        uint8 tierIndex
    );

    event ERC721PrizeAdded(
        uint256 indexed prizeId,
        address indexed collection,
        uint256 tokenId,
        uint8 tierIndex
    );

    event PricesUpdated(uint128 ethPrice, uint128 usdcPrice);

    event Withdrawal(address indexed token, address indexed to, uint256 amount);

    // ============ ERRORS ============

    error InsufficientPayment();
    error InvalidTier();
    error InvalidProbability();
    error NoPrizesAvailable();
    error SaleNotActive();
    error TransferFailed();
    error ZeroPrice();
    error ZeroAddress();

    // ============ USER FUNCTIONS ============

    function openWithETH() external payable returns (AwardedPrize[] memory prizes);

    function openWithUSDC() external returns (AwardedPrize[] memory prizes);

    // ============ ADMIN FUNCTIONS ============

    function configureTier(
        uint8 tierIndex,
        uint16 probability,
        bool isGuaranteed
    ) external;

    function setPrices(uint128 ethPrice, uint128 usdcPrice) external;

    function setSaleActive(bool active) external;

    function addERC20Prize(
        address token,
        uint96 amount,
        uint8 tierIndex
    ) external;

    function addERC20PrizeBatch(
        address token,
        uint96 amount,
        uint8 tierIndex,
        uint16 quantity
    ) external;

    function addERC721Prize(
        address collection,
        uint256 tokenId,
        uint8 tierIndex
    ) external;

    function addERC721PrizeBatch(
        address collection,
        uint256[] calldata tokenIds,
        uint8 tierIndex
    ) external;

    function withdrawETH(address to) external;

    function withdrawUSDC(address to) external;

    function emergencyWithdrawERC20(address token, address to) external;

    function emergencyWithdrawERC721(
        address collection,
        uint256 tokenId,
        address to
    ) external;

    // ============ VIEW FUNCTIONS ============

    function getAvailableERC20Prizes(uint8 tierIndex) external view returns (uint256);

    function getAvailableERC721Prizes(uint8 tierIndex) external view returns (uint256);

    function canOpen() external view returns (bool);

    function getUserOpenCount(address user) external view returns (uint256);

    function getTier(uint8 tierIndex) external view returns (PrizeTier memory);

    function getERC20Prize(uint256 prizeId) external view returns (ERC20Prize memory);

    function getERC721Prize(uint256 prizeId) external view returns (ERC721Prize memory);
}
