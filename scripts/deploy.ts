import { ethers, network, run } from "hardhat";

// USDC addresses per network
const USDC_ADDRESSES: Record<string, string> = {
  base: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", // Native USDC on Base
  baseSepolia: "0x036CbD53842c5426634e7929541eC2318f3dCF7e", // USDC on Base Sepolia
  hardhat: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", // For local testing (forked)
};

async function main() {
  const networkName = network.name;
  console.log(`\nDeploying GnarsLootbox to ${networkName}...`);
  console.log("================================================\n");

  const [deployer] = await ethers.getSigners();
  console.log("Deployer address:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Deployer balance:", ethers.formatEther(balance), "ETH\n");

  // Get USDC address for the network
  const usdcAddress = USDC_ADDRESSES[networkName];
  if (!usdcAddress) {
    throw new Error(`No USDC address configured for network: ${networkName}`);
  }
  console.log("USDC address:", usdcAddress);

  // Deploy the contract
  console.log("\nDeploying GnarsLootbox...");
  const GnarsLootbox = await ethers.getContractFactory("GnarsLootbox");
  const lootbox = await GnarsLootbox.deploy(usdcAddress, deployer.address);

  await lootbox.waitForDeployment();

  const lootboxAddress = await lootbox.getAddress();
  console.log("GnarsLootbox deployed to:", lootboxAddress);

  // Verify contract on block explorer (skip for local networks)
  if (networkName !== "hardhat" && networkName !== "localhost") {
    console.log("\nWaiting for block confirmations...");
    const deployTx = lootbox.deploymentTransaction();
    if (deployTx) {
      await deployTx.wait(5);
    }

    console.log("Verifying contract on BaseScan...");
    try {
      await run("verify:verify", {
        address: lootboxAddress,
        constructorArguments: [usdcAddress, deployer.address],
      });
      console.log("Contract verified successfully!");
    } catch (error: any) {
      if (error.message.includes("Already Verified")) {
        console.log("Contract is already verified.");
      } else {
        console.error("Verification failed:", error.message);
      }
    }
  }

  // Print deployment summary
  console.log("\n================================================");
  console.log("DEPLOYMENT SUMMARY");
  console.log("================================================");
  console.log("Network:        ", networkName);
  console.log("Contract:       ", lootboxAddress);
  console.log("Owner:          ", deployer.address);
  console.log("USDC:           ", usdcAddress);
  console.log("================================================\n");

  // Print next steps
  console.log("NEXT STEPS:");
  console.log("1. Configure tiers: lootbox.configureTier(tierIndex, probability, isGuaranteed)");
  console.log("2. Set prices: lootbox.setPrices(ethPrice, usdcPrice)");
  console.log("3. Add prizes: lootbox.addERC20Prize/addERC721Prize");
  console.log("4. Activate sale: lootbox.setSaleActive(true)");
  console.log("");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
