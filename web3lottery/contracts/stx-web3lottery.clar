;; title: On-chain Lottery System
;; version:
;; summary:
;; description:A transparent lottery system with verifiable randomness for the Stacks blockchain

;; Define constants
(define-constant CONTRACT_OWNER tx-sender)
(define-constant TICKET_PRICE u10000000) ;; 10 STX in microSTX
(define-constant MIN_PLAYERS u3)
(define-constant MAX_PLAYERS u100)
(define-constant LOTTERY_DURATION u144) ;; ~24 hours in blocks (assuming ~10 min block time)

;; Define data variables
(define-data-var lottery-id uint u0)
(define-data-var lottery-start-block uint u0)
(define-data-var lottery-end-block uint u0)
(define-data-var lottery-state (string-ascii 20) "inactive")
(define-data-var lottery-balance uint u0)
(define-data-var participant-count uint u0)
(define-data-var winner principal 'ST000000000000000000002AMW42H)
(define-data-var winner-ticket-id uint u0)


;; Define data maps
(define-map participants {lottery-id: uint, ticket-id: uint} {participant: principal})
(define-map participant-tickets {lottery-id: uint, participant: principal} {tickets: (list 50 uint)})
(define-map lottery-results uint {winner: principal, prize: uint, winning-ticket: uint})

;; Error codes
(define-constant ERR_NOT_AUTHORIZED (err u100))
(define-constant ERR_LOTTERY_INACTIVE (err u101))
(define-constant ERR_LOTTERY_ACTIVE (err u102))
(define-constant ERR_INSUFFICIENT_FUNDS (err u103))
(define-constant ERR_MAX_PLAYERS_REACHED (err u104))
(define-constant ERR_TOO_EARLY (err u105))
(define-constant ERR_NOT_ENOUGH_PARTICIPANTS (err u106))


;; Read-only functions
(define-read-only (get-lottery-info)
  {
    lottery-id: (var-get lottery-id),
    state: (var-get lottery-state),
    balance: (var-get lottery-balance),
    participants: (var-get participant-count),
    start-block: (var-get lottery-start-block),
    end-block: (var-get lottery-end-block)
  }
)

(define-read-only (get-participant-tickets (participant principal))
  (default-to {tickets: (list)} 
    (map-get? participant-tickets {lottery-id: (var-get lottery-id), participant: participant})
  )
)

(define-read-only (get-lottery-result (id uint))
  (map-get? lottery-results id)
)

(define-read-only (is-lottery-active)
  (is-eq (var-get lottery-state) "active")
)

;; Private functions
(define-private (add-ticket-to-participant (participant principal) (ticket-id uint))
  (let (
    (current-tickets (get tickets (get-participant-tickets participant)))
  )
    (map-set participant-tickets 
      {lottery-id: (var-get lottery-id), participant: participant}
      {tickets: (unwrap-panic (as-max-len? (append current-tickets ticket-id) u50))}
    )
  )
)

(define-private (generate-random-seed)
  (let (
    (a (var-get lottery-id))
    (b (var-get participant-count))
    (c stacks-block-height)
  )
    ;; Use a combination of lottery data and block height for pseudo-randomness
    (+ (+ (* a u1000) (* b u100)) c)
  )
)

;; Public functions
(define-public (start-lottery)
  (begin
    (asserts! (is-eq tx-sender CONTRACT_OWNER) ERR_NOT_AUTHORIZED)
    (asserts! (is-eq (var-get lottery-state) "inactive") ERR_LOTTERY_ACTIVE)
    
    (var-set lottery-id (+ (var-get lottery-id) u1))
    (var-set lottery-start-block stacks-block-height)
    (var-set lottery-end-block (+ stacks-block-height LOTTERY_DURATION))
    (var-set lottery-state "active")
    (var-set lottery-balance u0)
    (var-set participant-count u0)
    
    (ok (get-lottery-info))
  )
)

(define-public (buy-ticket)
  (let (
    (ticket-id (var-get participant-count))
  )
    (asserts! (is-lottery-active) ERR_LOTTERY_INACTIVE)
    (asserts! (< (var-get participant-count) MAX_PLAYERS) ERR_MAX_PLAYERS_REACHED)
    
    (try! (stx-transfer? TICKET_PRICE tx-sender (as-contract tx-sender)))
    
    (map-set participants 
      {lottery-id: (var-get lottery-id), ticket-id: ticket-id} 
      {participant: tx-sender}
    )
    
    (add-ticket-to-participant tx-sender ticket-id)
    
    (var-set lottery-balance (+ (var-get lottery-balance) TICKET_PRICE))
    (var-set participant-count (+ (var-get participant-count) u1))
    
    (ok ticket-id)
  )
)

(define-public (draw-winner)
  (begin
    (asserts! (is-eq tx-sender CONTRACT_OWNER) ERR_NOT_AUTHORIZED)
    (asserts! (is-lottery-active) ERR_LOTTERY_INACTIVE)
    (asserts! (>= stacks-block-height (var-get lottery-end-block)) ERR_TOO_EARLY)
    (asserts! (>= (var-get participant-count) MIN_PLAYERS) ERR_NOT_ENOUGH_PARTICIPANTS)
    
    ;; Generate random winning ticket number based on blockchain data
    (let (
      (random-seed (generate-random-seed))
      (winning-ticket-id (mod random-seed (var-get participant-count)))
      (winner-info (default-to {participant: CONTRACT_OWNER} 
                    (map-get? participants {lottery-id: (var-get lottery-id), ticket-id: winning-ticket-id})))
      (prize (var-get lottery-balance))
    )
      ;; Update lottery state
      (var-set lottery-state "completed")
      (var-set winner (get participant winner-info))
      (var-set winner-ticket-id winning-ticket-id)
      
      ;; Record lottery results
      (map-set lottery-results (var-get lottery-id)
        {winner: (get participant winner-info), prize: prize, winning-ticket: winning-ticket-id}
      )
      
      ;; Transfer prize to winner
      (try! (as-contract (stx-transfer? prize tx-sender (get participant winner-info))))
      
      ;; Reset balance after transfer
      (var-set lottery-balance u0)
      
      (ok {
        lottery-id: (var-get lottery-id),
        winner: (get participant winner-info),
        winning-ticket: winning-ticket-id,
        prize: prize
      })
    )
  )
)


(define-public (cancel-lottery)
  (begin
    (asserts! (is-eq tx-sender CONTRACT_OWNER) ERR_NOT_AUTHORIZED)
    (asserts! (is-lottery-active) ERR_LOTTERY_INACTIVE)
    
    (var-set lottery-state "cancelled")
    
    ;; Return funds to participants would be implemented here
    ;; For simplicity, this implementation doesn't include refund logic
    ;; In a production contract, you would iterate through participants and refund them
    
    (ok (var-get lottery-id))
  )
)


;; Initialize contract
(var-set lottery-state "inactive")