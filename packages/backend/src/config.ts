/**
 * ============================================================================
 *  THE ONLY FILE YOU NEED TO EDIT.
 *
 *  1. Put your token request below (URL, headers, JSON body).
 *  2. Say where the token is in the response (tokenPath).
 *  3. Say which hosts should get the token (targetHosts).
 *
 *  The plugin will send your request every `refreshMinutes`, pull the token
 *  out of the response, and put it into the header on matching requests.
 * ============================================================================
 */

export const config = {
  // STEP 1: your token request (sent as POST every `refreshMinutes`)
  request: {
    url: "https://auth.example.com/api/auth/login",
    headers: {
      "Content-Type": "application/json",
    },
    // Paste your JSON body here, exactly as your API expects it:
    body: {
      username: "YOUR_USERNAME",
      password: "YOUR_PASSWORD",
    },
  },

  // STEP 2: where is the token in the JSON response?
  // Response {"accessToken":"abc"}          -> "accessToken"
  // Response {"data":{"token":"abc"}}       -> "data.token"
  tokenPath: "accessToken",

  // STEP 3: which hosts receive the token header?
  targetHosts: ["api.example.com"],

  // Optional tweaks
  refreshMinutes: 5,
  headerName: "Authorization",
  headerPrefix: "Bearer ",
};
