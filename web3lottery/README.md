# On-chain Lottery System

A transparent and verifiable lottery system built for the Stacks blockchain using Clarity and Clarinet.

## Overview

This project implements a fully decentralized lottery system with the following features:

- **Transparency**: All lottery parameters, participants, and results are stored on-chain
- **Verifiable Randomness**: Winner selection uses blockchain-derived entropy for fairness
- **User Participation**: Simple interface for users to purchase tickets
- **Administrative Controls**: Contract owner can manage lottery lifecycle

## Contract Details

The lottery system operates on the following principles:

- Each lottery has a unique ID and fixed duration (~24 hours)
- Ticket price is set at 10 STX
- Minimum of 3 participants required for a valid draw
- Maximum of 100 participants per lottery
- All funds collected are awarded to the randomly selected winner

## Getting Started

### Prerequisites

- [Clarinet](https://github.com/hirosystems/clarinet) - Clarity development environment
- [Node.js](https://nodejs.org/) - For running tests
- [Vitest](https://vitest.dev/) - Testing framework

### Installation

1. Clone this repository:
```bash
git clone https://github.com/blessingesther/on-chain-lottery.git
cd on-chain-lottery
```

2. Install dependencies:
```bash
npm install
```

3. Start Clarinet console:
```bash
clarinet console
```

### Contract Deployment

1. Build the contract:
```bash
clarinet build
```

2. Deploy to testnet:
```bash
clarinet deployment apply --testnet
```

## Usage

### Contract Owner Actions

#### Start a new lottery:
```clarity
(contract-call? .lottery start-lottery)
```

#### Draw a winner (after lottery period ends):
```clarity
(contract-call? .lottery draw-winner)
```

#### Cancel a lottery (if needed):
```clarity
(contract-call? .lottery cancel-lottery)
```

### User Actions

#### Buy a lottery ticket:
```clarity
(contract-call? .lottery buy-ticket)
```

#### View current lottery information:
```clarity
(contract-call? .lottery get-lottery-info)
```

#### Check your tickets:
```clarity
(contract-call? .lottery get-participant-tickets tx-sender)
```

#### View results of a previous lottery:
```clarity
(contract-call? .lottery get-lottery-result u1)
```

## Testing

Run the test suite:

```bash
npm test
```

The tests verify:
- Lottery initialization and state transitions
- Ticket purchasing functionality
- Random winner selection
- Prize distribution
- Authorization controls

## Security Considerations

- Randomness is derived from multiple blockchain sources but is still pseudorandom
- Contract owner has administrative privileges that require trust
- Users should verify contract source code before participation

## Future Improvements

- Implement refund mechanism for canceled lotteries
- Add time-based automatic lottery cycles
- Create multiple lottery categories with different prize pools
- Integrate with oracle services for enhanced randomness

## License

MIT

## Contributors

- Your Name (@blessingesther)