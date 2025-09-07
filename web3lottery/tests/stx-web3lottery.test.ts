import { describe, expect, it } from "vitest";

const CONTRACT_OWNER = "ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM";
const USER1 = "ST2CY5V39NHDPWSXMW9QDT3HC3GD6Q6XX4CFRK9AG";
const USER2 = "ST2JHG361ZXG51QTKY2NQCVBPPRRE2KZB1HR05NNC";
const USER3 = "ST2NEB84ASENDXKYGJPQW86YXQCEFEX2ZQPG87ND";

let mockBlockchain = {
  blockHeight: 100,
  contracts: {
    lottery: {
      lotteryId: 0,
      lotteryState: "inactive",
      lotteryStartBlock: 0,
      lotteryEndBlock: 0,
      lotteryBalance: 0,
      participantCount: 0,
      winner: null,
      winnerTicketId: 0,
      participants: new Map(),
      participantTickets: new Map(),
      lotteryResults: new Map(),
    }
  },
  balances: {
    [CONTRACT_OWNER]: 1000000000,
    [USER1]: 100000000,
    [USER2]: 100000000,
    [USER3]: 100000000,
  }
};

// Mock contract functions
const mockContractCalls = {
  // Reset the mock state for each test
  resetState() {
    mockBlockchain.blockHeight = 100;
    mockBlockchain.contracts.lottery.lotteryId = 0;
    mockBlockchain.contracts.lottery.lotteryState = "inactive";
    mockBlockchain.contracts.lottery.lotteryStartBlock = 0;
    mockBlockchain.contracts.lottery.lotteryEndBlock = 0;
    mockBlockchain.contracts.lottery.lotteryBalance = 0;
    mockBlockchain.contracts.lottery.participantCount = 0;
    mockBlockchain.contracts.lottery.winner = null;
    mockBlockchain.contracts.lottery.winnerTicketId = 0;
    mockBlockchain.contracts.lottery.participants = new Map();
    mockBlockchain.contracts.lottery.participantTickets = new Map();
    mockBlockchain.contracts.lottery.lotteryResults = new Map();
    mockBlockchain.balances = {
      [CONTRACT_OWNER]: 1000000000,
      [USER1]: 100000000,
      [USER2]: 100000000,
      [USER3]: 100000000,
    };
  },

  startLottery(caller: string) {
    // Check authorization
    if (caller !== CONTRACT_OWNER) {
      return { type: "error", value: 100 }; // ERR_NOT_AUTHORIZED
    }

    // Check if lottery is already active
    if (mockBlockchain.contracts.lottery.lotteryState === "active") {
      return { type: "error", value: 102 }; // ERR_LOTTERY_ACTIVE
    }

    // Start a new lottery
    mockBlockchain.contracts.lottery.lotteryId += 1;
    mockBlockchain.contracts.lottery.lotteryStartBlock = mockBlockchain.blockHeight;
    mockBlockchain.contracts.lottery.lotteryEndBlock = mockBlockchain.blockHeight + 144; // LOTTERY_DURATION
    mockBlockchain.contracts.lottery.lotteryState = "active";
    mockBlockchain.contracts.lottery.lotteryBalance = 0;
    mockBlockchain.contracts.lottery.participantCount = 0;

    return {
      type: "ok",
      value: {
        lotteryId: mockBlockchain.contracts.lottery.lotteryId,
        state: mockBlockchain.contracts.lottery.lotteryState,
        balance: mockBlockchain.contracts.lottery.lotteryBalance,
        participants: mockBlockchain.contracts.lottery.participantCount,
        startBlock: mockBlockchain.contracts.lottery.lotteryStartBlock,
        endBlock: mockBlockchain.contracts.lottery.lotteryEndBlock
      }
    };
  },

  buyTicket(caller: string) {
    const TICKET_PRICE = 10000000; // 10 STX
    const MAX_PLAYERS = 100;

    // Check if lottery is active
    if (mockBlockchain.contracts.lottery.lotteryState !== "active") {
      return { type: "error", value: 101 }; // ERR_LOTTERY_INACTIVE
    }

    // Check if max players reached
    if (mockBlockchain.contracts.lottery.participantCount >= MAX_PLAYERS) {
      return { type: "error", value: 104 }; // ERR_MAX_PLAYERS_REACHED
    }

    // Check if user has enough funds
    if (mockBlockchain.balances[caller] < TICKET_PRICE) {
      return { type: "error", value: 103 }; // ERR_INSUFFICIENT_FUNDS
    }

    // Process ticket purchase
    mockBlockchain.balances[caller] -= TICKET_PRICE;
    const ticketId = mockBlockchain.contracts.lottery.participantCount;

    // Store participant data
    const participantKey = `${mockBlockchain.contracts.lottery.lotteryId}-${ticketId}`;
    mockBlockchain.contracts.lottery.participants.set(participantKey, { participant: caller });

    // Add ticket to participant's tickets
    const participantTicketsKey = `${mockBlockchain.contracts.lottery.lotteryId}-${caller}`;
    const currentTickets = mockBlockchain.contracts.lottery.participantTickets.get(participantTicketsKey)?.tickets || [];
    mockBlockchain.contracts.lottery.participantTickets.set(participantTicketsKey, { tickets: [...currentTickets, ticketId] });

    // Update lottery balance and participant count
    mockBlockchain.contracts.lottery.lotteryBalance += TICKET_PRICE;
    mockBlockchain.contracts.lottery.participantCount += 1;

    return { type: "ok", value: ticketId };
  },

  drawWinner(caller: string) {
    const MIN_PLAYERS = 3;

    // Check authorization
    if (caller !== CONTRACT_OWNER) {
      return { type: "error", value: 100 }; // ERR_NOT_AUTHORIZED
    }

    // Check if lottery is active
    if (mockBlockchain.contracts.lottery.lotteryState !== "active") {
      return { type: "error", value: 101 }; // ERR_LOTTERY_INACTIVE
    }

    // Check if lottery end block has been reached
    if (mockBlockchain.blockHeight < mockBlockchain.contracts.lottery.lotteryEndBlock) {
      return { type: "error", value: 105 }; // ERR_TOO_EARLY
    }

    // Check if minimum player count has been reached
    if (mockBlockchain.contracts.lottery.participantCount < MIN_PLAYERS) {
      return { type: "error", value: 106 }; // ERR_NOT_ENOUGH_PARTICIPANTS
    }

    // For testing purposes, this is a deterministic random selection
    // In the real contract, this would use blockchain-derived entropy
    const winningTicketId = mockBlockchain.contracts.lottery.participantCount > 0 
      ? Math.floor(Math.random() * mockBlockchain.contracts.lottery.participantCount) 
      : 0;

    // Get winner
    const winnerKey = `${mockBlockchain.contracts.lottery.lotteryId}-${winningTicketId}`;
    const winnerInfo = mockBlockchain.contracts.lottery.participants.get(winnerKey);
    const winner = winnerInfo ? winnerInfo.participant : CONTRACT_OWNER;
    const prize = mockBlockchain.contracts.lottery.lotteryBalance;

    // Update lottery state
    mockBlockchain.contracts.lottery.lotteryState = "completed";
    mockBlockchain.contracts.lottery.winner = winner;
    mockBlockchain.contracts.lottery.winnerTicketId = winningTicketId;

    // Record lottery results
    mockBlockchain.contracts.lottery.lotteryResults.set(
      mockBlockchain.contracts.lottery.lotteryId,
      { winner, prize, winningTicket: winningTicketId }
    );

    // Transfer prize to winner
    mockBlockchain.balances[winner] += prize;
    mockBlockchain.contracts.lottery.lotteryBalance = 0;

    return {
      type: "ok",
      value: {
        lotteryId: mockBlockchain.contracts.lottery.lotteryId,
        winner,
        winningTicket: winningTicketId,
        prize
      }
    };
  },

  cancelLottery(caller: string) {
    // Check authorization
    if (caller !== CONTRACT_OWNER) {
      return { type: "error", value: 100 }; // ERR_NOT_AUTHORIZED
    }

    // Check if lottery is active
    if (mockBlockchain.contracts.lottery.lotteryState !== "active") {
      return { type: "error", value: 101 }; // ERR_LOTTERY_INACTIVE
    }

    // Cancel lottery
    mockBlockchain.contracts.lottery.lotteryState = "cancelled";

    // In a real implementation, you'd refund participants here

    return { type: "ok", value: mockBlockchain.contracts.lottery.lotteryId };
  },

  getLotteryInfo() {
    return {
      lotteryId: mockBlockchain.contracts.lottery.lotteryId,
      state: mockBlockchain.contracts.lottery.lotteryState,
      balance: mockBlockchain.contracts.lottery.lotteryBalance,
      participants: mockBlockchain.contracts.lottery.participantCount,
      startBlock: mockBlockchain.contracts.lottery.lotteryStartBlock,
      endBlock: mockBlockchain.contracts.lottery.lotteryEndBlock
    };
  },

  // Simulates block progression
  advanceBlocks(count: number) {
    mockBlockchain.blockHeight += count;
  }
};

// Begin test suite
describe("Lottery System Contract", () => {
  // Reset state before each test
  beforeEach(() => {
    mockContractCalls.resetState();
  });

  describe("startLottery", () => {
    it("should allow the contract owner to start a lottery", () => {
      const result = mockContractCalls.startLottery(CONTRACT_OWNER);
      expect(result.type).toBe("ok");
      expect(result.value.lotteryId).toBe(1);
      expect(result.value.state).toBe("active");
    });

    it("should not allow non-owners to start a lottery", () => {
      const result = mockContractCalls.startLottery(USER1);
      expect(result.type).toBe("error");
      expect(result.value).toBe(100); // ERR_NOT_AUTHORIZED
    });

    it("should not allow starting a lottery when one is already active", () => {
      mockContractCalls.startLottery(CONTRACT_OWNER);
      const result = mockContractCalls.startLottery(CONTRACT_OWNER);
      expect(result.type).toBe("error");
      expect(result.value).toBe(102); // ERR_LOTTERY_ACTIVE
    });
  });

  describe("buyTicket", () => {
    it("should allow users to buy tickets when lottery is active", () => {
      mockContractCalls.startLottery(CONTRACT_OWNER);
      const result = mockContractCalls.buyTicket(USER1);
      expect(result.type).toBe("ok");
      expect(result.value).toBe(0); // First ticket ID

      const lotteryInfo = mockContractCalls.getLotteryInfo();
      expect(lotteryInfo.participants).toBe(1);
      expect(lotteryInfo.balance).toBe(10000000); // TICKET_PRICE
    });

    it("should not allow buying tickets when lottery is inactive", () => {
      const result = mockContractCalls.buyTicket(USER1);
      expect(result.type).toBe("error");
      expect(result.value).toBe(101); // ERR_LOTTERY_INACTIVE
    });

    it("should update participant count and lottery balance correctly when multiple tickets are bought", () => {
      mockContractCalls.startLottery(CONTRACT_OWNER);
      mockContractCalls.buyTicket(USER1);
      mockContractCalls.buyTicket(USER2);
      mockContractCalls.buyTicket(USER3);

      const lotteryInfo = mockContractCalls.getLotteryInfo();
      expect(lotteryInfo.participants).toBe(3);
      expect(lotteryInfo.balance).toBe(30000000); // 3 * TICKET_PRICE
    });
  });

  describe("drawWinner", () => {
    it("should not allow drawing a winner before the lottery end block", () => {
      mockContractCalls.startLottery(CONTRACT_OWNER);
      mockContractCalls.buyTicket(USER1);
      mockContractCalls.buyTicket(USER2);
      mockContractCalls.buyTicket(USER3);

      const result = mockContractCalls.drawWinner(CONTRACT_OWNER);
      expect(result.type).toBe("error");
      expect(result.value).toBe(105); // ERR_TOO_EARLY
    });

    it("should not allow drawing a winner with fewer than minimum participants", () => {
      mockContractCalls.startLottery(CONTRACT_OWNER);
      mockContractCalls.buyTicket(USER1);
      mockContractCalls.advanceBlocks(150); // Advance past end block

      const result = mockContractCalls.drawWinner(CONTRACT_OWNER);
      expect(result.type).toBe("error");
      expect(result.value).toBe(106); // ERR_NOT_ENOUGH_PARTICIPANTS
    });

    it("should successfully draw a winner when all conditions are met", () => {
      mockContractCalls.startLottery(CONTRACT_OWNER);
      mockContractCalls.buyTicket(USER1);
      mockContractCalls.buyTicket(USER2);
      mockContractCalls.buyTicket(USER3);
      mockContractCalls.advanceBlocks(150); // Advance past end block

      const result = mockContractCalls.drawWinner(CONTRACT_OWNER);
      expect(result.type).toBe("ok");
      expect(result.value.lotteryId).toBe(1);
      expect(result.value.prize).toBe(30000000); // 3 * TICKET_PRICE
      
      // The winner should be one of the participants
      const possibleWinners = [USER1, USER2, USER3];
      expect(possibleWinners).toContain(result.value.winner);
      
      // The lottery state should be completed
      expect(mockContractCalls.getLotteryInfo().state).toBe("completed");
    });

    it("should transfer the prize to the winner", () => {
      const initialBalance1 = mockBlockchain.balances[USER1];
      const initialBalance2 = mockBlockchain.balances[USER2];
      const initialBalance3 = mockBlockchain.balances[USER3];

      mockContractCalls.startLottery(CONTRACT_OWNER);
      mockContractCalls.buyTicket(USER1);
      mockContractCalls.buyTicket(USER2);
      mockContractCalls.buyTicket(USER3);
      mockContractCalls.advanceBlocks(150);

      const result = mockContractCalls.drawWinner(CONTRACT_OWNER);
      const winner = result.value.winner;

      // Check that the winner received the prize
      if (winner === USER1) {
        expect(mockBlockchain.balances[USER1]).toBe(initialBalance1 - 10000000 + 30000000);
        expect(mockBlockchain.balances[USER2]).toBe(initialBalance2 - 10000000);
        expect(mockBlockchain.balances[USER3]).toBe(initialBalance3 - 10000000);
      } else if (winner === USER2) {
        expect(mockBlockchain.balances[USER1]).toBe(initialBalance1 - 10000000);
        expect(mockBlockchain.balances[USER2]).toBe(initialBalance2 - 10000000 + 30000000);
        expect(mockBlockchain.balances[USER3]).toBe(initialBalance3 - 10000000);
      } else if (winner === USER3) {
        expect(mockBlockchain.balances[USER1]).toBe(initialBalance1 - 10000000);
        expect(mockBlockchain.balances[USER2]).toBe(initialBalance2 - 10000000);
        expect(mockBlockchain.balances[USER3]).toBe(initialBalance3 - 10000000 + 30000000);
      }

      // The lottery balance should be reset to 0
      expect(mockBlockchain.contracts.lottery.lotteryBalance).toBe(0);
    });
  });

  describe("cancelLottery", () => {
    it("should allow the contract owner to cancel an active lottery", () => {
      mockContractCalls.startLottery(CONTRACT_OWNER);
      const result = mockContractCalls.cancelLottery(CONTRACT_OWNER);
      expect(result.type).toBe("ok");
      expect(mockContractCalls.getLotteryInfo().state).toBe("cancelled");
    });

    it("should not allow non-owners to cancel a lottery", () => {
      mockContractCalls.startLottery(CONTRACT_OWNER);
      const result = mockContractCalls.cancelLottery(USER1);
      expect(result.type).toBe("error");
      expect(result.value).toBe(100); // ERR_NOT_AUTHORIZED
    });

    it("should not allow cancelling an inactive lottery", () => {
      const result = mockContractCalls.cancelLottery(CONTRACT_OWNER);
      expect(result.type).toBe("error");
      expect(result.value).toBe(101); // ERR_LOTTERY_INACTIVE
    });
  });

  describe("Full lottery lifecycle", () => {
    it("should successfully complete a full lottery cycle", () => {
      // 1. Start the lottery
      mockContractCalls.startLottery(CONTRACT_OWNER);
      expect(mockContractCalls.getLotteryInfo().state).toBe("active");
      
      // 2. Users buy tickets
      mockContractCalls.buyTicket(USER1);
      mockContractCalls.buyTicket(USER2);
      mockContractCalls.buyTicket(USER3);
      expect(mockContractCalls.getLotteryInfo().participants).toBe(3);
      
      // 3. Time passes
      mockContractCalls.advanceBlocks(150);
      
      // 4. Draw winner
      const drawResult = mockContractCalls.drawWinner(CONTRACT_OWNER);
      expect(drawResult.type).toBe("ok");
      expect(mockContractCalls.getLotteryInfo().state).toBe("completed");
      
      // 5. Start a new lottery
      const newLotteryResult = mockContractCalls.startLottery(CONTRACT_OWNER);
      expect(newLotteryResult.type).toBe("ok");
      expect(newLotteryResult.value.lotteryId).toBe(2);
    });
  });
});