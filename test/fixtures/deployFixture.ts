import { ethers } from "hardhat";

export async function deployLootboxFixture() {
  const [owner, user1, user2, user3] = await ethers.getSigners();

  // Deploy mock tokens
  const MockERC20 = await ethers.getContractFactory("MockERC20");
  const mockUSDC = await MockERC20.deploy("USD Coin", "USDC", 6);
  const mockPrizeToken = await MockERC20.deploy("Prize Token", "PRZ", 18);

  const MockERC721 = await ethers.getContractFactory("MockERC721");
  const mockNFT = await MockERC721.deploy("Test NFT", "TNFT");

  // Deploy lootbox
  const GnarsLootbox = await ethers.getContractFactory("GnarsLootbox");
  const lootbox = await GnarsLootbox.deploy(
    await mockUSDC.getAddress(),
    owner.address
  );

  // Setup initial state
  const ethPrice = ethers.parseEther("0.01");
  const usdcPrice = ethers.parseUnits("10", 6); // 10 USDC

  return {
    lootbox,
    mockUSDC,
    mockPrizeToken,
    mockNFT,
    owner,
    user1,
    user2,
    user3,
    ethPrice,
    usdcPrice,
  };
}

export async function deployConfiguredLootboxFixture() {
  const fixture = await deployLootboxFixture();
  const { lootbox, mockPrizeToken, mockNFT, owner, ethPrice, usdcPrice } = fixture;

  // Set prices
  await lootbox.setPrices(ethPrice, usdcPrice);

  // Configure tiers
  // Tier 0: Guaranteed (100%)
  await lootbox.configureTier(0, 10000, true);
  // Tier 1: Common bonus (25%)
  await lootbox.configureTier(1, 2500, false);
  // Tier 2: Rare bonus (5%)
  await lootbox.configureTier(2, 500, false);

  // Add ERC20 prizes to tier 0 (guaranteed)
  const prizeAmount = ethers.parseEther("100");
  await mockPrizeToken.mint(owner.address, prizeAmount * 10n);
  await mockPrizeToken.approve(await lootbox.getAddress(), prizeAmount * 10n);
  await lootbox.addERC20PrizeBatch(
    await mockPrizeToken.getAddress(),
    prizeAmount,
    0,
    5
  );

  // Add ERC20 prizes to tier 1 (common)
  await mockPrizeToken.mint(owner.address, prizeAmount * 5n);
  await mockPrizeToken.approve(await lootbox.getAddress(), prizeAmount * 5n);
  await lootbox.addERC20PrizeBatch(
    await mockPrizeToken.getAddress(),
    prizeAmount,
    1,
    5
  );

  // Add NFT prizes to tier 2 (rare)
  const nftIds: bigint[] = [];
  for (let i = 0; i < 3; i++) {
    const tx = await mockNFT.mint(owner.address);
    const receipt = await tx.wait();
    const event = receipt?.logs[0];
    if (event) {
      const tokenId = BigInt(event.topics[3]);
      nftIds.push(tokenId);
    }
  }

  await mockNFT.setApprovalForAll(await lootbox.getAddress(), true);
  await lootbox.addERC721PrizeBatch(await mockNFT.getAddress(), nftIds, 2);

  // Activate sale
  await lootbox.setSaleActive(true);

  return {
    ...fixture,
    prizeAmount,
    nftIds,
  };
}
