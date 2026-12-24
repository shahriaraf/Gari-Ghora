# Unfinished work and next steps

## Not built

- Registration and profile editing.
- Editing or cancelling trips and offers.
- Sharing contact details between driver and passenger after booking.
- Android notification tray alerts. Notifications show inside the app only.

## Known limits

- Offer status and notifications are polled every 5 seconds, so updates can be a few seconds late.
- The app loads only the first 50 items of each list, although the API supports paging.
- App tests cover time and model logic only, not the screens.
- The release APK is signed with the debug key, which is fine for evaluation but not for a store release.
- The OTP is a fixed test code.

## What I would improve next

1. Share name and phone with both sides once a trip is booked.
2. Push notifications with FCM.
3. Real OTP: random, short-lived and single-use, sent by SMS.
4. Let drivers cancel trips and passengers withdraw offers.
5. Screen tests for the app, and CI that runs all tests on each push.
6. Refresh tokens, and sign out on one device only.