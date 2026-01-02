import { ethers } from "hardhat";

const LOOTBOX_ADDRESS = "0xb71dEde5F52F0Fc13Bb97E886816867D288365a8";
const PRIZE_TOKEN_ADDRESS = "0xCAE6Fbac55277378F02522262EEF973321cb4Abb";
const PRIZE_NFT_ADDRESS = "0xC7543B39E38967255E8f72ce6571C75508DF2e13";

async function main() {
  console.log("\nAbrindo Lootbox...");
  console.log("================================================\n");

  const [user] = await ethers.getSigners();
  console.log("Usuário:", user.address);

  const lootbox = await ethers.getContractAt("GnarsLootbox", LOOTBOX_ADDRESS);
  const prizeToken = await ethers.getContractAt("MockERC20", PRIZE_TOKEN_ADDRESS);
  const prizeNFT = await ethers.getContractAt("MockERC721", PRIZE_NFT_ADDRESS);

  // Saldo antes
  const ethBefore = await ethers.provider.getBalance(user.address);
  const tokenBefore = await prizeToken.balanceOf(user.address);
  const nftBefore = await prizeNFT.balanceOf(user.address);

  console.log("Saldo antes:");
  console.log("  ETH:", ethers.formatEther(ethBefore));
  console.log("  GPRIZE:", ethers.formatEther(tokenBefore));
  console.log("  NFTs:", nftBefore.toString());

  // Abrir lootbox
  const ethPrice = await lootbox.ethPrice();
  console.log("\nPreço:", ethers.formatEther(ethPrice), "ETH");
  console.log("\nAbrindo lootbox...");

  const tx = await lootbox.openWithETH({ value: ethPrice });
  const receipt = await tx.wait();

  // Buscar eventos de prêmios
  console.log("\n================================================");
  console.log("PRÊMIOS GANHOS:");
  console.log("================================================");

  const prizeEvents = receipt?.logs.filter((log: any) => {
    try {
      const parsed = lootbox.interface.parseLog({ topics: log.topics as string[], data: log.data });
      return parsed?.name === "PrizeAwarded";
    } catch {
      return false;
    }
  });

  const tierNames = ["Garantido", "Comum", "Raro", "Lendário"];

  if (prizeEvents && prizeEvents.length > 0) {
    for (const log of prizeEvents) {
      const parsed = lootbox.interface.parseLog({ topics: log.topics as string[], data: log.data });
      if (parsed) {
        const prizeType = parsed.args.prizeType;
        const tierIndex = parsed.args.tierIndex;
        const amountOrTokenId = parsed.args.amountOrTokenId;

        if (prizeType === 0n) {
          // ERC-20
          console.log(`  ✅ ${tierNames[Number(tierIndex)]}: ${ethers.formatEther(amountOrTokenId)} GPRIZE`);
        } else {
          // ERC-721
          console.log(`  ✅ ${tierNames[Number(tierIndex)]}: NFT #${amountOrTokenId}`);
        }
      }
    }
  } else {
    console.log("  Nenhum prêmio encontrado nos logs");
  }

  // Saldo depois
  const ethAfter = await ethers.provider.getBalance(user.address);
  const tokenAfter = await prizeToken.balanceOf(user.address);
  const nftAfter = await prizeNFT.balanceOf(user.address);

  console.log("\n================================================");
  console.log("SALDO APÓS:");
  console.log("================================================");
  console.log("  GPRIZE:", ethers.formatEther(tokenAfter), `(+${ethers.formatEther(tokenAfter - tokenBefore)})`);
  console.log("  NFTs:", nftAfter.toString(), `(+${(nftAfter - nftBefore).toString()})`);
  console.log("================================================");

  // Estatísticas
  const userOpens = await lootbox.getUserOpenCount(user.address);
  const totalOpens = await lootbox.totalOpened();
  console.log("\nEstatísticas:");
  console.log("  Suas aberturas:", userOpens.toString());
  console.log("  Total aberturas:", totalOpens.toString());
  console.log("");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
