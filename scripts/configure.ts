import { ethers } from "hardhat";

// Endereço do contrato deployado
const LOOTBOX_ADDRESS = "0xb71dEde5F52F0Fc13Bb97E886816867D288365a8";

async function main() {
  console.log("\nConfigurando GnarsLootbox...");
  console.log("================================================\n");

  const [owner] = await ethers.getSigners();
  console.log("Owner:", owner.address);

  // Conectar ao contrato
  const lootbox = await ethers.getContractAt("GnarsLootbox", LOOTBOX_ADDRESS);

  // ============ 1. CONFIGURAR TIERS ============
  console.log("\n1. Configurando tiers...");

  // Tier 0: Garantido (100%) - sempre ganha algo
  await lootbox.configureTier(0, 10000, true);
  console.log("   Tier 0 (Garantido): 100%");

  // Tier 1: Comum (30%) - chance de bônus
  await lootbox.configureTier(1, 3000, false);
  console.log("   Tier 1 (Comum): 30%");

  // Tier 2: Raro (10%) - chance de prêmio raro
  await lootbox.configureTier(2, 1000, false);
  console.log("   Tier 2 (Raro): 10%");

  // Tier 3: Lendário (1%) - chance de prêmio lendário
  await lootbox.configureTier(3, 100, false);
  console.log("   Tier 3 (Lendário): 1%");

  // ============ 2. DEFINIR PREÇOS ============
  console.log("\n2. Definindo preços...");

  const ethPrice = ethers.parseEther("0.001"); // 0.001 ETH
  const usdcPrice = ethers.parseUnits("1", 6); // 1 USDC

  await lootbox.setPrices(ethPrice, usdcPrice);
  console.log("   ETH: 0.001 ETH");
  console.log("   USDC: 1 USDC");

  // ============ 3. ATIVAR VENDA ============
  console.log("\n3. Ativando venda...");
  await lootbox.setSaleActive(true);
  console.log("   Venda ativada!");

  // ============ RESUMO ============
  console.log("\n================================================");
  console.log("CONFIGURAÇÃO CONCLUÍDA!");
  console.log("================================================");
  console.log("Contrato:", LOOTBOX_ADDRESS);
  console.log("Preço ETH:", ethers.formatEther(ethPrice), "ETH");
  console.log("Preço USDC:", ethers.formatUnits(usdcPrice, 6), "USDC");
  console.log("Venda ativa:", await lootbox.saleActive());
  console.log("================================================\n");

  console.log("IMPORTANTE: Agora você precisa adicionar prêmios!");
  console.log("Execute: npx hardhat run scripts/addPrizes.ts --network baseSepolia");
  console.log("");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
