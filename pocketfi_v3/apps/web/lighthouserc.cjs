module.exports = {
  ci: {
    collect: {
      url: ["http://127.0.0.1:3100/", "http://127.0.0.1:3100/pricing"],
      startServerCommand: "npm run start -- --port 3100",
    },
    assert: {
      assertions: {
        "largest-contentful-paint": ["error", { maxNumericValue: 2500 }],
        "interactive": ["error", { maxNumericValue: 2500 }],
      },
    },
  },
};
