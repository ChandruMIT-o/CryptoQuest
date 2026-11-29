Right now, the cryptoquest application is fully frontend based with local storage for data. 
I want to migrate the backend to firebase using cloud functions and firestore. 
I want to use the existing frontend code and replace the local storage with firebase / firestore.

---

1) We need to test the backend services with proper test suite.
2) Make sure that there are no frontend hardcoded answers, all the answers to the puzzle should come from the backend.

3) IMPORTANT: No player should be able to probe the frontend html, css, js to find answers to questions.

4) Right now, dev mode is common, add an admin login who can use the dev mode. [Again, even that should be coming from the backend], no hardcoded anwsers.

5) Create a proper Login / Sign up system.

