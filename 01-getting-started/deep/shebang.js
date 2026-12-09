#!/usr/bin/env node
// The first line is a "hashbang": the OS uses it to find the interpreter when the file is executed directly.
// JavaScript treats it as a comment only when it is the very first line.
console.log("shebang script ran; argv[0] is node:", process.argv[0].endsWith("node"));
