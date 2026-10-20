# Security Specifications for Shamsul Huda Smriti Sangsad (R:) Ledger App

## Data Invariants
1. Member details such as id, name, mobile, address, and creation date must always be formatted as non-empty valid strings.
2. Financial transactions (deposits, loans, incomes, expenses, and bank transactions) must have positive or neutral numeric amounts (no negative amounts allowed).
3. The chronological period for all transactions must be constrained to either `prior` or `since_12_march`.
4. Bank transactions must limit Bank name selection of legitimate, recognized banks.

## The "Dirty Dozen" (Malicious/Stale Payloads)
The following payloads should be strictly rejected by firestore security rules:
1. Member document with positive size spoofing isVerified field.
2. Member with empty string name.
3. Member with non-alphanumeric large identifier.
4. Deposit with negative transaction amount.
5. Deposit with unexpected period value (e.g. `invalid_period`).
6. Deposit without memberId reference.
7. Loan transaction missing `borrowerName`.
8. Loan with unexpected type (neither `give` nor `receive`).
9. Income details with huge category text size (denial of wallet attack).
10. Expense entry with random unknown field keys.
11. Bank transaction with invalid type (`lend`).
12. Bank transaction with missing bank name string.

## Rules Verification Strategy
The Firestore security rules will be generated using a default-deny block, validating payload structure with custom entity verification schemas (`isValidMember`, `isValidDeposit`, `isValidLoan`, `isValidIncome`, `isValidExpense`, `isValidBankTransaction`) ensuring full identity and structural coverage on all writes.
