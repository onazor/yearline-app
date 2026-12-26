#!/bin/sh
# builds the app once, then runs four groups of browser tests at the same time, each with its own database
npx next build || exit 1
PORT=3418 npx playwright test finish & a=$!
PORT=3419 npx playwright test daily-use navigation planning & b=$!
# the password in the login tests is "only for the tests"
PORT=3420 PASSWORD_HASH=$(node -e 'import("./lib/session.ts").then((s) => console.log(s.hashPassword("only for the tests")))') npx playwright test login & c=$!
PORT=3421 TODAY=2026-12-26 npx playwright test december & d=$!
wait $a; x=$?; wait $b; y=$?; wait $c; z=$?; wait $d; w=$?
[ $x = 0 ] && [ $y = 0 ] && [ $z = 0 ] && [ $w = 0 ]
