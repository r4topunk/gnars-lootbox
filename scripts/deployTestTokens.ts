import { ethers } from "hardhat";

const LOOTBOX_ADDRESS = "0xb71dEde5F52F0Fc13Bb97E886816867D288365a8";

async function main() {
  console.log("\nDeployando tokens de teste...");
  console.log("================================================\n");

  const [owner] = await ethers.getSigners();
  console.log("Owner:", owner.address);

  // ============ DEPLOY ERC-20 ============
  console.log("\n1. Deployando token ERC-20 de teste...");
  const MockERC20 = await ethers.getContractFactory("MockERC20");
  const prizeToken = await MockERC20.deploy("Gnars Prize Token", "GPRIZE", 18);
  await prizeToken.waitForDeployment();
  const prizeTokenAddress = await prizeToken.getAddress();
  console.log("   Token ERC-20:", prizeTokenAddress);

  // Mint tokens para o owner
  const mintAmount = ethers.parseEther("10000"); // 10,000 tokens
  await prizeToken.mint(owner.address, mintAmount);
  console.log("   Mintado:", ethers.formatEther(mintAmount), "GPRIZE");

  // ============ DEPLOY ERC-721 ============
  console.log("\n2. Deployando NFT ERC-721 de teste...");
  const MockERC721 = await ethers.getContractFactory("MockERC721");
  const prizeNFT = await MockERC721.deploy("Gnars Prize NFT", "GNFT");
  await prizeNFT.waitForDeployment();
  const prizeNFTAddress = await prizeNFT.getAddress();
  console.log("   NFT ERC-721:", prizeNFTAddress);

  // Mint NFTs para o owner
  console.log("   Mintando 10 NFTs...");
  for (let i = 0; i < 10; i++) {
    await prizeNFT.mint(owner.address);
  }
  console.log("   Mintado: 10 NFTs (IDs 0-9)");

  // ============ ADICIONAR PRÊMIOS À LOOTBOX ============
  console.log("\n3. Adicionando prêmios à lootbox...");

  const lootbox = await ethers.getContractAt("GnarsLootbox", LOOTBOX_ADDRESS);

  // Aprovar e adicionar ERC-20 ao Tier 0 (garantido)
  const prizeAmount = ethers.parseEther("100"); // 100 tokens por prêmio
  const erc20Quantity = 20;
  const totalERC20 = prizeAmount * BigInt(erc20Quantity);

  await prizeToken.approve(LOOTBOX_ADDRESS, totalERC20);
  await lootbox.addERC20PrizeBatch(prizeTokenAddress, prizeAmount, 0, erc20Quantity);
  console.log("   Tier 0 (Garantido): +", erc20Quantity, "prêmios de 100 GPRIZE cada");

  // Aprovar e adicionar ERC-20 ao Tier 1 (comum - 30%)
  const tier1Amount = ethers.parseEther("500"); // 500 tokens por prêmio
  const tier1Quantity = 10;
  const totalTier1 = tier1Amount * BigInt(tier1Quantity);

  await prizeToken.approve(LOOTBOX_ADDRESS, totalTier1);
  await lootbox.addERC20PrizeBatch(prizeTokenAddress, tier1Amount, 1, tier1Quantity);
  console.log("   Tier 1 (Comum 30%): +", tier1Quantity, "prêmios de 500 GPRIZE cada");

  // Aprovar e adicionar NFTs ao Tier 2 (raro - 10%)
  await prizeNFT.setApprovalForAll(LOOTBOX_ADDRESS, true);
  await lootbox.addERC721PrizeBatch(prizeNFTAddress, [0, 1, 2, 3, 4], 2);
  console.log("   Tier 2 (Raro 10%): + 5 NFTs (IDs 0-4)");

  // Adicionar NFTs ao Tier 3 (lendário - 1%)
  await lootbox.addERC721PrizeBatch(prizeNFTAddress, [5, 6, 7, 8, 9], 3);
  console.log("   Tier 3 (Lendário 1%): + 5 NFTs (IDs 5-9)");

  // ============ ATIVAR VENDA ============
  console.log("\n4. Ativando venda...");
  await lootbox.setSaleActive(true);
  console.log("   Venda ativada!");

  // ============ RESUMO ============
  console.log("\n================================================");
  console.log("DEPLOY CONCLUÍDO!");
  console.log("================================================");
  console.log("Token ERC-20:    ", prizeTokenAddress);
  console.log("NFT ERC-721:     ", prizeNFTAddress);
  console.log("Lootbox:         ", LOOTBOX_ADDRESS);
  console.log("================================================");
  console.log("\nPRÊMIOS DISPONÍVEIS:");
  console.log("Tier 0 (Garantido):", (await lootbox.getAvailableERC20Prizes(0)).toString(), "ERC-20");
  console.log("Tier 1 (Comum 30%):", (await lootbox.getAvailableERC20Prizes(1)).toString(), "ERC-20");
  console.log("Tier 2 (Raro 10%):", (await lootbox.getAvailableERC721Prizes(2)).toString(), "NFTs");
  console.log("Tier 3 (Lendário 1%):", (await lootbox.getAvailableERC721Prizes(3)).toString(), "NFTs");
  console.log("================================================");
  console.log("\nVenda ativa:", await lootbox.saleActive());
  console.log("Preço ETH:", ethers.formatEther(await lootbox.ethPrice()), "ETH");
  console.log("Preço USDC:", ethers.formatUnits(await lootbox.usdcPrice(), 6), "USDC");
  console.log("================================================");
  console.log("\nPRONTO PARA USAR!");
  console.log("Abra a lootbox enviando 0.001 ETH para openWithETH()");
  console.log("");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
