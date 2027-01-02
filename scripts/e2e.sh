#!/bin/sh
# builds the app once, then runs six groups of browser tests at the same time, each with its own databases
npx next build || exit 1
PORT=3418 npx playwright test finish & a=$!
PORT=3419 npx playwright test daily-use navigation planning & b=$!
# the password in the login tests is "only for the tests"
PORT=3420 PASSWORD_HASH=$(node -e 'import("./lib/session.ts").then((s) => console.log(s.hashPassword("only for the tests")))') npx playwright test login & c=$!
PORT=3421 TODAY=2026-12-26 npx playwright test december profile wrapped & d=$!
PORT=3422 npx playwright test expenses & e=$!
PORT=3423 npx playwright test food income & f=$!
wait $a; v=$?; wait $b; w=$?; wait $c; x=$?; wait $d; y=$?; wait $e; z=$?; wait $f; u=$?
[ $v = 0 ] && [ $w = 0 ] && [ $x = 0 ] && [ $y = 0 ] && [ $z = 0 ] && [ $u = 0 ]
