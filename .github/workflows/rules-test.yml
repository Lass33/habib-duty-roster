name: Database rules test
on:
  push:
  workflow_dispatch:
jobs:
  rules:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-java@v5
        with:
          distribution: temurin
          java-version: '21'
      - uses: actions/setup-node@v5
        with:
          node-version: '22'
      - name: Prepare the test
        run: |
          mkdir -p rt && cp firestore.rules rules-test.mjs rt/
          cd rt
          echo '{"name":"roster-rules-test","private":true,"type":"module","devDependencies":{"@firebase/rules-unit-testing":"^3.0.4","firebase":"^10.12.2","firebase-tools":"^13.0.0"}}' > package.json
          echo '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"port":8080}}}' > firebase.json
      - name: Install test tools
        working-directory: rt
        run: npm install --no-audit --no-fund
      - name: Run the rules test on Google's test database
        working-directory: rt
        run: npx firebase emulators:exec --only firestore --project demo-roster "node rules-test.mjs"
