import { ethers } from "hardhat";

// Endereços
const LOOTBOX_ADDRESS = "0xb71dEde5F52F0Fc13Bb97E886816867D288365a8";

// Adicione aqui os endereços dos seus tokens de prêmio
const PRIZE_TOKEN_ADDRESS = ""; // Endereço do token ERC-20 de prêmio
const PRIZE_NFT_ADDRESS = "";   // Endereço da coleção NFT de prêmio

async function main() {
  console.log("\nAdicionando prêmios à Lootbox...");
  console.log("================================================\n");

  const [owner] = await ethers.getSigners();
  console.log("Owner:", owner.address);

  const lootbox = await ethers.getContractAt("GnarsLootbox", LOOTBOX_ADDRESS);

  // ============ VERIFICAR CONFIGURAÇÃO ============
  if (!PRIZE_TOKEN_ADDRESS && !PRIZE_NFT_ADDRESS) {
    console.log("⚠️  ATENÇÃO: Nenhum token de prêmio configurado!");
    console.log("");
    console.log("Edite este arquivo e configure:");
    console.log("  - PRIZE_TOKEN_ADDRESS: endereço do token ERC-20");
    console.log("  - PRIZE_NFT_ADDRESS: endereço da coleção NFT");
    console.log("");
    console.log("Exemplo de como adicionar prêmios manualmente:");
    console.log("");
    console.log("// Adicionar prêmio ERC-20 ao Tier 0 (garantido)");
    console.log("// Primeiro: aprovar o token para o contrato da lootbox");
    console.log("// await token.approve(LOOTBOX_ADDRESS, amount);");
    console.log("// await lootbox.addERC20Prize(tokenAddress, amount, tierIndex);");
    console.log("");
    console.log("// Adicionar prêmio NFT ao Tier 2 (raro)");
    console.log("// Primeiro: aprovar o NFT para o contrato da lootbox");
    console.log("// await nft.approve(LOOTBOX_ADDRESS, tokenId);");
    console.log("// await lootbox.addERC721Prize(nftAddress, tokenId, tierIndex);");
    return;
  }

  // ============ ADICIONAR PRÊMIOS ERC-20 ============
  if (PRIZE_TOKEN_ADDRESS) {
    console.log("Adicionando prêmios ERC-20...");

    const token = await ethers.getContractAt("IERC20", PRIZE_TOKEN_ADDRESS);
    const amount = ethers.parseEther("10"); // 10 tokens por prêmio
    const quantity = 10; // 10 prêmios

    // Aprovar tokens
    const totalAmount = amount * BigInt(quantity);
    await token.approve(LOOTBOX_ADDRESS, totalAmount);
    console.log("   Aprovado:", ethers.formatEther(totalAmount), "tokens");

    // Adicionar ao Tier 0 (garantido)
    await lootbox.addERC20PrizeBatch(PRIZE_TOKEN_ADDRESS, amount, 0, quantity);
    console.log("   Adicionado", quantity, "prêmios ao Tier 0 (Garantido)");
  }

  // ============ ADICIONAR PRÊMIOS NFT ============
  if (PRIZE_NFT_ADDRESS) {
    console.log("\nAdicionando prêmios NFT...");

    const nft = await ethers.getContractAt("IERC721", PRIZE_NFT_ADDRESS);

    // Aprovar todos os NFTs
    await nft.setApprovalForAll(LOOTBOX_ADDRESS, true);
    console.log("   NFTs aprovados");

    // Adicione os IDs dos NFTs que você quer colocar como prêmio
    const nftIds = [0, 1, 2]; // Exemplo: NFTs com IDs 0, 1 e 2

    // Adicionar ao Tier 2 (raro)
    await lootbox.addERC721PrizeBatch(PRIZE_NFT_ADDRESS, nftIds, 2);
    console.log("   Adicionado", nftIds.length, "NFTs ao Tier 2 (Raro)");
  }

  // ============ VERIFICAR PRÊMIOS ============
  console.log("\n================================================");
  console.log("PRÊMIOS DISPONÍVEIS:");
  console.log("================================================");
  console.log("Tier 0 (Garantido):");
  console.log("  ERC-20:", (await lootbox.getAvailableERC20Prizes(0)).toString());
  console.log("  ERC-721:", (await lootbox.getAvailableERC721Prizes(0)).toString());
  console.log("Tier 1 (Comum):");
  console.log("  ERC-20:", (await lootbox.getAvailableERC20Prizes(1)).toString());
  console.log("  ERC-721:", (await lootbox.getAvailableERC721Prizes(1)).toString());
  console.log("Tier 2 (Raro):");
  console.log("  ERC-20:", (await lootbox.getAvailableERC20Prizes(2)).toString());
  console.log("  ERC-721:", (await lootbox.getAvailableERC721Prizes(2)).toString());
  console.log("Tier 3 (Lendário):");
  console.log("  ERC-20:", (await lootbox.getAvailableERC20Prizes(3)).toString());
  console.log("  ERC-721:", (await lootbox.getAvailableERC721Prizes(3)).toString());
  console.log("================================================\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
