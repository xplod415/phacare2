# PhaCare Security Specification

## 1. Data Invariants
1. **User Preferences (`/users/{userId}`)**: Only the authenticated, verified owner (`request.auth.uid == userId`) can read or write their preference document. `favoriteCaregiverIds` is strictly bounded to at most 20 items, and `uid` must equal `request.auth.uid`.
2. **Pre-visit Briefing (`/seniors/{seniorId}`)**: A senior profile belongs strictly to `ownerId == request.auth.uid`. `ownerId` and `createdAt` are immutable after creation. All strings have strict maxLength constraints and `chronicConditions` is bounded to `<= 10` strings.
3. **Care Bookings (`/bookings/{bookingId}`)**: A booking belongs strictly to `ownerId == request.auth.uid`. Status transitions are guarded; once `status == 'completed'`, the booking is locked (terminal state lock) against further mutation. All updates use action-specific `affectedKeys().hasOnly(...)` allowlists.
4. **Hospital Carpools (`/carpools/{carpoolId}`)**: Contains zero PII (no names, phones, emails, or street addresses—only district, hospital name, date, time, fare, and seat counts). Only `isOpen == true` rides are listable by signed-in users. Non-owners can only update `seatsTaken`, `participantUids`, and `updatedAt` within seat bounds (`1 <= seatsTaken <= maxSeats <= 4`, `participantUids.size() <= 6`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read/write to `/seniors/s1`.
2. Spoofed `ownerId` on create in `/bookings/b1` (`ownerId: "victim_uid"`).
3. Unverified email (`email_verified: false`) attempting write to `/seniors/s2`.
4. Shadow field injection (`isAdmin: true` or `verified: true`) on `/users/{uid}`.
5. Oversized document ID (`1500` chars) on `/seniors/{id}`.
6. Oversized string field (`name` > 80 chars or `doctorNoteSummary` > 600 chars).
7. Mutating immutable `ownerId` or `createdAt` on `/bookings/{id}` update.
8. Updating a booking after `status == 'completed'` (terminal state bypass).
9. Modifying unwhitelisted fields (e.g., `estimatedPriceTHB`) during a status update action.
10. Injecting unbounded array (`favoriteCaregiverIds` length 25 > 20) on `/users/{uid}`.
11. Reading another user's `/seniors/{id}` or `/bookings/{id}` via `get` or `list`.
12. Exceeding `maxSeats` or forging `baseFareTHB` when joining a `/carpools/{id}` ride as a non-owner.
