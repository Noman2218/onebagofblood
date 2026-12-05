# One Bag of Blood (Vibe Forge, Track B1)
React + Vite frontend, Firebase Firestore backend.

## Setup
1. Firebase Console -> new project -> Firestore Database -> Create
2. Project settings -> Add web app -> config copy karein
3. `.env.example` ko `.env` banayein, values bharein
4. Firestore -> Rules tab -> `firestore.rules` paste -> Publish
5. `npm install` then `npm run dev`
6. Demo data: `http://localhost:5173/?seed=1` kholein, neeche "Demo data daalein" dabayein (ek baar)

## Deploy (optional, live link ke liye)
npm i -g firebase-tools, firebase login, firebase init hosting (public: dist), npm run build, firebase deploy

## Structure
- src/firebase.js, src/services.js : backend layer
- src/matching.js : compatibility, 90 din eligibility, area ranking
- firestore.rules : validation + security
- src/pages, src/components : UI

## Presentation (5 min)
1. Problem: WhatsApp forwards mein galat group, area missing, purana number
2. Demo: Find donor (O+ , Saddar) -> ranked list -> Call/WhatsApp
3. Demo: Requests -> "Donor dhoondein" button -> auto search
4. Matching logic: compatibility + eligibility (90 din) + proximity (area, zone, Karachi)
5. Architecture: React UI -> services layer -> Firestore, rules validate data
6. Limitations + future: OTP phone verification, donor self-delete, SMS alerts, hospital partnerships
