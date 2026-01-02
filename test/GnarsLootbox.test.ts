import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-toolbox/network-helpers";
import {
  deployLootboxFixture,
  deployConfiguredLootboxFixture,
} from "./fixtures/deployFixture";

describe("GnarsLootbox", function () {
  describe("Deployment", function () {
    it("should deploy with correct initial state", async function () {
      const { lootbox, mockUSDC, owner } = await loadFixture(deployLootboxFixture);

      expect(await lootbox.owner()).to.equal(owner.address);
      expect(await lootbox.usdc()).to.equal(await mockUSDC.getAddress());
      expect(await lootbox.saleActive()).to.equal(false);
      expect(await lootbox.totalOpened()).to.equal(0);
    });

    it("should reject zero address for USDC", async function () {
      const [owner] = await ethers.getSigners();
      const GnarsLootbox = await ethers.getContractFactory("GnarsLootbox");

      await expect(
        GnarsLootbox.deploy(ethers.ZeroAddress, owner.address)
      ).to.be.revertedWithCustomError(GnarsLootbox, "ZeroAddress");
    });
  });

  describe("Configuration", function () {
    describe("Tier Configuration", function () {
      it("should allow owner to configure tiers", async function () {
        const { lootbox } = await loadFixture(deployLootboxFixture);

        await expect(lootbox.configureTier(0, 10000, true))
          .to.emit(lootbox, "TierConfigured")
          .withArgs(0, 10000, true);

        const tier = await lootbox.getTier(0);
        expect(tier.probability).to.equal(10000);
        expect(tier.isGuaranteed).to.equal(true);
        expect(tier.exists).to.equal(true);
      });

      it("should reject non-owner tier configuration", async function () {
        const { lootbox, user1 } = await loadFixture(deployLootboxFixture);

        await expect(
          lootbox.connect(user1).configureTier(0, 10000, true)
        ).to.be.revertedWithCustomError(lootbox, "OwnableUnauthorizedAccount");
      });

      it("should enforce probability bounds", async function () {
        const { lootbox } = await loadFixture(deployLootboxFixture);

        await expect(
          lootbox.configureTier(0, 10001, false)
        ).to.be.revertedWithCustomError(lootbox, "InvalidProbability");
      });

      it("should reject invalid tier index", async function () {
        const { lootbox } = await loadFixture(deployLootboxFixture);

        await expect(
          lootbox.configureTier(10, 5000, false)
        ).to.be.revertedWithCustomError(lootbox, "InvalidTier");
      });

      it("should set probability to MAX for guaranteed tiers", async function () {
        const { lootbox } = await loadFixture(deployLootboxFixture);

        await lootbox.configureTier(0, 5000, true);
        const tier = await lootbox.getTier(0);
        expect(tier.probability).to.equal(10000);
      });
    });

    describe("Price Configuration", function () {
      it("should allow owner to set prices", async function () {
        const { lootbox, ethPrice, usdcPrice } = await loadFixture(deployLootboxFixture);

        await expect(lootbox.setPrices(ethPrice, usdcPrice))
          .to.emit(lootbox, "PricesUpdated")
          .withArgs(ethPrice, usdcPrice);

        expect(await lootbox.ethPrice()).to.equal(ethPrice);
        expect(await lootbox.usdcPrice()).to.equal(usdcPrice);
      });

      it("should reject zero prices", async function () {
        const { lootbox, ethPrice } = await loadFixture(deployLootboxFixture);

        await expect(
          lootbox.setPrices(0, ethPrice)
        ).to.be.revertedWithCustomError(lootbox, "ZeroPrice");

        await expect(
          lootbox.setPrices(ethPrice, 0)
        ).to.be.revertedWithCustomError(lootbox, "ZeroPrice");
      });
    });

    describe("Sale State", function () {
      it("should allow owner to toggle sale state", async function () {
        const { lootbox } = await loadFixture(deployLootboxFixture);

        await lootbox.setSaleActive(true);
        expect(await lootbox.saleActive()).to.equal(true);

        await lootbox.setSaleActive(false);
        expect(await lootbox.saleActive()).to.equal(false);
      });
    });
  });

  describe("Prize Management", function () {
    describe("ERC20 Prizes", function () {
      it("should add ERC20 prize to specified tier", async function () {
        const { lootbox, mockPrizeToken, owner } = await loadFixture(deployLootboxFixture);
        const amount = ethers.parseEther("100");

        await lootbox.configureTier(0, 10000, true);
        await mockPrizeToken.mint(owner.address, amount);
        await mockPrizeToken.approve(await lootbox.getAddress(), amount);

        await expect(
          lootbox.addERC20Prize(await mockPrizeToken.getAddress(), amount, 0)
        )
          .to.emit(lootbox, "ERC20PrizeAdded")
          .withArgs(0, await mockPrizeToken.getAddress(), amount, 0);

        expect(await lootbox.getAvailableERC20Prizes(0)).to.equal(1);
      });

      it("should reject adding prize to non-existent tier", async function () {
        const { lootbox, mockPrizeToken, owner } = await loadFixture(deployLootboxFixture);
        const amount = ethers.parseEther("100");

        await mockPrizeToken.mint(owner.address, amount);
        await mockPrizeToken.approve(await lootbox.getAddress(), amount);

        await expect(
          lootbox.addERC20Prize(await mockPrizeToken.getAddress(), amount, 0)
        ).to.be.revertedWithCustomError(lootbox, "InvalidTier");
      });

      it("should batch add multiple ERC20 prizes", async function () {
        const { lootbox, mockPrizeToken, owner } = await loadFixture(deployLootboxFixture);
        const amount = ethers.parseEther("100");
        const quantity = 5;

        await lootbox.configureTier(0, 10000, true);
        await mockPrizeToken.mint(owner.address, amount * BigInt(quantity));
        await mockPrizeToken.approve(await lootbox.getAddress(), amount * BigInt(quantity));

        await lootbox.addERC20PrizeBatch(
          await mockPrizeToken.getAddress(),
          amount,
          0,
          quantity
        );

        expect(await lootbox.getAvailableERC20Prizes(0)).to.equal(quantity);
      });
    });

    describe("ERC721 Prizes", function () {
      it("should add ERC721 prize to specified tier", async function () {
        const { lootbox, mockNFT, owner } = await loadFixture(deployLootboxFixture);

        await lootbox.configureTier(0, 10000, true);
        await mockNFT.mint(owner.address);
        await mockNFT.approve(await lootbox.getAddress(), 0);

        await expect(lootbox.addERC721Prize(await mockNFT.getAddress(), 0, 0))
          .to.emit(lootbox, "ERC721PrizeAdded")
          .withArgs(0, await mockNFT.getAddress(), 0, 0);

        expect(await lootbox.getAvailableERC721Prizes(0)).to.equal(1);
        expect(await mockNFT.ownerOf(0)).to.equal(await lootbox.getAddress());
      });

      it("should batch add multiple NFTs", async function () {
        const { lootbox, mockNFT, owner } = await loadFixture(deployLootboxFixture);

        await lootbox.configureTier(0, 10000, true);

        // Mint NFTs
        await mockNFT.mintBatch(owner.address, 3);
        await mockNFT.setApprovalForAll(await lootbox.getAddress(), true);

        await lootbox.addERC721PrizeBatch(await mockNFT.getAddress(), [0, 1, 2], 0);

        expect(await lootbox.getAvailableERC721Prizes(0)).to.equal(3);
      });
    });
  });

  describe("Lootbox Opening", function () {
    describe("ETH Payment", function () {
      it("should accept exact ETH payment", async function () {
        const { lootbox, user1, ethPrice } = await loadFixture(
          deployConfiguredLootboxFixture
        );

        await expect(
          lootbox.connect(user1).openWithETH({ value: ethPrice })
        ).to.emit(lootbox, "LootboxOpened");

        expect(await lootbox.getUserOpenCount(user1.address)).to.equal(1);
        expect(await lootbox.totalOpened()).to.equal(1);
      });

      it("should reject insufficient ETH", async function () {
        const { lootbox, user1, ethPrice } = await loadFixture(
          deployConfiguredLootboxFixture
        );

        await expect(
          lootbox.connect(user1).openWithETH({ value: ethPrice / 2n })
        ).to.be.revertedWithCustomError(lootbox, "InsufficientPayment");
      });

      it("should refund excess ETH", async function () {
        const { lootbox, user1, ethPrice } = await loadFixture(
          deployConfiguredLootboxFixture
        );

        const excessAmount = ethPrice * 2n;
        const balanceBefore = await ethers.provider.getBalance(user1.address);

        const tx = await lootbox.connect(user1).openWithETH({ value: excessAmount });
        const receipt = await tx.wait();
        const gasUsed = receipt!.gasUsed * receipt!.gasPrice;

        const balanceAfter = await ethers.provider.getBalance(user1.address);
        const expectedBalance = balanceBefore - ethPrice - gasUsed;

        expect(balanceAfter).to.equal(expectedBalance);
      });

      it("should reject when sale is not active", async function () {
        const { lootbox, user1, ethPrice } = await loadFixture(deployLootboxFixture);

        await lootbox.setPrices(ethPrice, ethPrice);

        await expect(
          lootbox.connect(user1).openWithETH({ value: ethPrice })
        ).to.be.revertedWithCustomError(lootbox, "SaleNotActive");
      });
    });

    describe("USDC Payment", function () {
      it("should accept USDC payment with approval", async function () {
        const { lootbox, mockUSDC, user1, usdcPrice } = await loadFixture(
          deployConfiguredLootboxFixture
        );

        await mockUSDC.mint(user1.address, usdcPrice);
        await mockUSDC.connect(user1).approve(await lootbox.getAddress(), usdcPrice);

        await expect(lootbox.connect(user1).openWithUSDC()).to.emit(
          lootbox,
          "LootboxOpened"
        );

        expect(await mockUSDC.balanceOf(await lootbox.getAddress())).to.equal(usdcPrice);
      });

      it("should reject without approval", async function () {
        const { lootbox, mockUSDC, user1, usdcPrice } = await loadFixture(
          deployConfiguredLootboxFixture
        );

        await mockUSDC.mint(user1.address, usdcPrice);

        await expect(lootbox.connect(user1).openWithUSDC()).to.be.reverted;
      });
    });

    describe("Prize Distribution", function () {
      it("should always award guaranteed tier prize", async function () {
        const { lootbox, mockPrizeToken, user1, ethPrice, prizeAmount } =
          await loadFixture(deployConfiguredLootboxFixture);

        const balanceBefore = await mockPrizeToken.balanceOf(user1.address);

        await lootbox.connect(user1).openWithETH({ value: ethPrice });

        const balanceAfter = await mockPrizeToken.balanceOf(user1.address);
        expect(balanceAfter).to.be.greaterThan(balanceBefore);
      });

      it("should emit PrizeAwarded events", async function () {
        const { lootbox, user1, ethPrice } = await loadFixture(
          deployConfiguredLootboxFixture
        );

        await expect(
          lootbox.connect(user1).openWithETH({ value: ethPrice })
        ).to.emit(lootbox, "PrizeAwarded");
      });

      it("should transfer ERC20 prizes to user", async function () {
        const { lootbox, mockPrizeToken, user1, ethPrice, prizeAmount } =
          await loadFixture(deployConfiguredLootboxFixture);

        await lootbox.connect(user1).openWithETH({ value: ethPrice });

        // User should have received at least the guaranteed prize
        expect(await mockPrizeToken.balanceOf(user1.address)).to.be.gte(prizeAmount);
      });

      it("should handle multiple opens correctly", async function () {
        const { lootbox, mockUSDC, user1, usdcPrice } = await loadFixture(
          deployConfiguredLootboxFixture
        );

        // Mint enough USDC for multiple opens
        await mockUSDC.mint(user1.address, usdcPrice * 3n);
        await mockUSDC.connect(user1).approve(await lootbox.getAddress(), usdcPrice * 3n);

        await lootbox.connect(user1).openWithUSDC();
        await lootbox.connect(user1).openWithUSDC();
        await lootbox.connect(user1).openWithUSDC();

        expect(await lootbox.getUserOpenCount(user1.address)).to.equal(3);
        expect(await lootbox.totalOpened()).to.equal(3);
      });
    });
  });

  describe("Security", function () {
    describe("Pausable", function () {
      it("should allow owner to pause", async function () {
        const { lootbox } = await loadFixture(deployConfiguredLootboxFixture);

        await lootbox.pause();
        expect(await lootbox.paused()).to.equal(true);
      });

      it("should prevent opening when paused", async function () {
        const { lootbox, user1, ethPrice } = await loadFixture(
          deployConfiguredLootboxFixture
        );

        await lootbox.pause();

        await expect(
          lootbox.connect(user1).openWithETH({ value: ethPrice })
        ).to.be.revertedWithCustomError(lootbox, "EnforcedPause");
      });

      it("should allow owner to unpause", async function () {
        const { lootbox, user1, ethPrice } = await loadFixture(
          deployConfiguredLootboxFixture
        );

        await lootbox.pause();
        await lootbox.unpause();

        await expect(
          lootbox.connect(user1).openWithETH({ value: ethPrice })
        ).to.emit(lootbox, "LootboxOpened");
      });
    });

    describe("Access Control", function () {
      it("should reject unauthorized admin calls", async function () {
        const { lootbox, user1, ethPrice, usdcPrice } = await loadFixture(
          deployLootboxFixture
        );

        await expect(
          lootbox.connect(user1).setPrices(ethPrice, usdcPrice)
        ).to.be.revertedWithCustomError(lootbox, "OwnableUnauthorizedAccount");

        await expect(
          lootbox.connect(user1).configureTier(0, 5000, false)
        ).to.be.revertedWithCustomError(lootbox, "OwnableUnauthorizedAccount");

        await expect(
          lootbox.connect(user1).setSaleActive(true)
        ).to.be.revertedWithCustomError(lootbox, "OwnableUnauthorizedAccount");

        await expect(
          lootbox.connect(user1).pause()
        ).to.be.revertedWithCustomError(lootbox, "OwnableUnauthorizedAccount");
      });

      it("should allow ownership transfer", async function () {
        const { lootbox, owner, user1 } = await loadFixture(deployLootboxFixture);

        await lootbox.transferOwnership(user1.address);
        expect(await lootbox.owner()).to.equal(user1.address);
      });
    });
  });

  describe("Withdrawals", function () {
    it("should allow owner to withdraw ETH", async function () {
      const { lootbox, owner, user1, ethPrice } = await loadFixture(
        deployConfiguredLootboxFixture
      );

      await lootbox.connect(user1).openWithETH({ value: ethPrice });

      const ownerBalanceBefore = await ethers.provider.getBalance(owner.address);
      const contractBalance = await ethers.provider.getBalance(await lootbox.getAddress());

      const tx = await lootbox.withdrawETH(owner.address);
      const receipt = await tx.wait();
      const gasUsed = receipt!.gasUsed * receipt!.gasPrice;

      const ownerBalanceAfter = await ethers.provider.getBalance(owner.address);
      expect(ownerBalanceAfter).to.equal(
        ownerBalanceBefore + contractBalance - gasUsed
      );
    });

    it("should allow owner to withdraw USDC", async function () {
      const { lootbox, mockUSDC, owner, user1, usdcPrice } = await loadFixture(
        deployConfiguredLootboxFixture
      );

      await mockUSDC.mint(user1.address, usdcPrice);
      await mockUSDC.connect(user1).approve(await lootbox.getAddress(), usdcPrice);
      await lootbox.connect(user1).openWithUSDC();

      await expect(lootbox.withdrawUSDC(owner.address))
        .to.emit(lootbox, "Withdrawal")
        .withArgs(await mockUSDC.getAddress(), owner.address, usdcPrice);
    });

    it("should allow emergency ERC20 withdrawal", async function () {
      const { lootbox, mockPrizeToken, owner } = await loadFixture(
        deployConfiguredLootboxFixture
      );

      const contractBalance = await mockPrizeToken.balanceOf(await lootbox.getAddress());
      const ownerBalanceBefore = await mockPrizeToken.balanceOf(owner.address);

      await lootbox.emergencyWithdrawERC20(
        await mockPrizeToken.getAddress(),
        owner.address
      );

      const ownerBalanceAfter = await mockPrizeToken.balanceOf(owner.address);
      expect(ownerBalanceAfter).to.equal(ownerBalanceBefore + contractBalance);
    });

    it("should reject withdrawals from non-owner", async function () {
      const { lootbox, user1 } = await loadFixture(deployConfiguredLootboxFixture);

      await expect(
        lootbox.connect(user1).withdrawETH(user1.address)
      ).to.be.revertedWithCustomError(lootbox, "OwnableUnauthorizedAccount");
    });
  });

  describe("View Functions", function () {
    it("should return correct available prize counts", async function () {
      const { lootbox } = await loadFixture(deployConfiguredLootboxFixture);

      expect(await lootbox.getAvailableERC20Prizes(0)).to.equal(5);
      expect(await lootbox.getAvailableERC20Prizes(1)).to.equal(5);
      expect(await lootbox.getAvailableERC721Prizes(2)).to.equal(3);
    });

    it("should return canOpen status correctly", async function () {
      const { lootbox } = await loadFixture(deployLootboxFixture);

      expect(await lootbox.canOpen()).to.equal(false);

      await lootbox.setPrices(
        ethers.parseEther("0.01"),
        ethers.parseUnits("10", 6)
      );
      await lootbox.configureTier(0, 10000, true);
      await lootbox.setSaleActive(true);

      // Still false because no prizes
      expect(await lootbox.canOpen()).to.equal(false);
    });

    it("should return user statistics", async function () {
      const { lootbox, user1, ethPrice } = await loadFixture(
        deployConfiguredLootboxFixture
      );

      expect(await lootbox.getUserOpenCount(user1.address)).to.equal(0);

      await lootbox.connect(user1).openWithETH({ value: ethPrice });

      expect(await lootbox.getUserOpenCount(user1.address)).to.equal(1);
    });
  });

  describe("Edge Cases", function () {
    it("should handle opening when prizes run out", async function () {
      const { lootbox, mockPrizeToken, mockUSDC, owner, user1, usdcPrice } =
        await loadFixture(deployLootboxFixture);

      // Configure with minimal prizes
      await lootbox.setPrices(
        ethers.parseEther("0.01"),
        usdcPrice
      );
      await lootbox.configureTier(0, 10000, true);

      // Add only 2 ERC20 prizes
      const amount = ethers.parseEther("100");
      await mockPrizeToken.mint(owner.address, amount * 2n);
      await mockPrizeToken.approve(await lootbox.getAddress(), amount * 2n);
      await lootbox.addERC20PrizeBatch(await mockPrizeToken.getAddress(), amount, 0, 2);

      await lootbox.setSaleActive(true);

      // Mint USDC for opens
      await mockUSDC.mint(user1.address, usdcPrice * 3n);
      await mockUSDC.connect(user1).approve(await lootbox.getAddress(), usdcPrice * 3n);

      // First two opens should work
      await lootbox.connect(user1).openWithUSDC();
      await lootbox.connect(user1).openWithUSDC();

      // Third open - no guaranteed prizes left, but should still work (just no prize)
      await lootbox.connect(user1).openWithUSDC();

      expect(await lootbox.getAvailableERC20Prizes(0)).to.equal(0);
    });

    it("should handle contract receiving ETH directly", async function () {
      const { lootbox, owner } = await loadFixture(deployLootboxFixture);

      await owner.sendTransaction({
        to: await lootbox.getAddress(),
        value: ethers.parseEther("1"),
      });

      expect(await ethers.provider.getBalance(await lootbox.getAddress())).to.equal(
        ethers.parseEther("1")
      );
    });
  });
});
