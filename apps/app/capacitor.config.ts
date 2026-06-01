// Capacitor wrapper stub — activated in v1.1 (Sessions 26-28) if App Store
// presence needed per §7.5. See SPEC.md §3.7 forward-compatibility audit.
// @capacitor/cli is not installed yet — add it when native wrappers ship.

const config = {
  appId: "fr.restassured.app",
  appName: "RestAssured",
  webDir: "out",
  server: {
    androidScheme: "https" as const,
    iosScheme: "https" as const,
    url: "https://app.restassured.fr",
  },
  // restassured:// deep link scheme — registered when native wrappers ship
};

export default config;
