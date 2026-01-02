# Gnars Lootbox

A decentralized lootbox smart contract on Base network that distributes ERC-20 tokens and ERC-721 NFTs as prizes using a "Guaranteed + Chance" model.

## Features

- **Dual Payment**: Accept ETH or USDC as payment
- **Multi-Asset Prizes**: Support for both ERC-20 tokens and ERC-721 NFTs
- **Tiered Probability System**: Configurable prize tiers with different win rates
- **Guaranteed + Bonus Model**: Users always win a base prize, with chances for rarer rewards
- **On-chain Randomness**: Uses `block.prevrandao` for prize selection
- **Security**: ReentrancyGuard, Pausable, and Ownable access control

## Prize Tiers

| Tier | Type | Probability | Description |
|------|------|-------------|-------------|
| 0 | Guaranteed | 100% | Always awarded |
| 1 | Common | Configurable | Bonus prize |
| 2 | Rare | Configurable | Rare bonus |
| 3 | Legendary | Configurable | Ultra rare |

## Tech Stack

- **Solidity**: 0.8.24
- **Framework**: Hardhat
- **Testing**: TypeScript + Chai
- **Libraries**: OpenZeppelin Contracts v5.x
- **Network**: Base (Mainnet & Sepolia)

## Installation

```bash
# Clone the repository
git clone https://github.com/your-username/gnars-lootbox.git
cd gnars-lootbox

# Install dependencies
npm install

# Copy environment file
cp .env.example .env
```

## Configuration

Edit `.env` with your credentials:

```env
PRIVATE_KEY=your_private_key_here
BASESCAN_API_KEY=your_basescan_api_key
```

## Usage

### Compile Contracts

```bash
npm run compile
```

### Run Tests

```bash
npm test
```

### Deploy

```bash
# Deploy to Base Sepolia (testnet)
npm run deploy:base-sepolia

# Deploy to Base Mainnet
npm run deploy:base
```

### Configure Lootbox

```bash
# Configure tiers, prices, and activate sale
npm run configure:base-sepolia
```

### Add Prizes

```bash
# Deploy test tokens and add as prizes
npx hardhat run scripts/deployTestTokens.ts --network baseSepolia
```

### Open Lootbox

```bash
# Test opening a lootbox
npx hardhat run scripts/openLootbox.ts --network baseSepolia
```

## Contract Architecture

```
GnarsLootbox
├── Ownable (access control)
├── ReentrancyGuard (reentrancy protection)
├── Pausable (emergency stop)
└── ERC721Holder (receive NFTs)
```

### Main Functions

**User Functions:**
- `openWithETH()` - Open lootbox with ETH payment
- `openWithUSDC()` - Open lootbox with USDC payment

**Admin Functions:**
- `configureTier(tierIndex, probability, isGuaranteed)` - Set tier probabilities
- `setPrices(ethPrice, usdcPrice)` - Set lootbox prices
- `addERC20Prize(token, amount, tierIndex)` - Add ERC-20 prize
- `addERC721Prize(collection, tokenId, tierIndex)` - Add NFT prize
- `setSaleActive(active)` - Enable/disable sales
- `withdrawETH(to)` / `withdrawUSDC(to)` - Withdraw funds
- `pause()` / `unpause()` - Emergency controls

## Deployed Contracts (Base Sepolia)

| Contract | Address |
|----------|---------|
| GnarsLootbox | `0xb71dEde5F52F0Fc13Bb97E886816867D288365a8` |
| Test Token (GPRIZE) | `0xCAE6Fbac55277378F02522262EEF973321cb4Abb` |
| Test NFT (GNFT) | `0xC7543B39E38967255E8f72ce6571C75508DF2e13` |

## Security Considerations

- **Randomness**: Uses `block.prevrandao` which is suitable for low/medium value prizes. For high-value implementations, consider integrating Chainlink VRF.
- **Reentrancy**: Protected with OpenZeppelin's ReentrancyGuard
- **Access Control**: Admin functions restricted to contract owner
- **Emergency**: Pausable functionality for emergency situations

## License

MIT

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.
