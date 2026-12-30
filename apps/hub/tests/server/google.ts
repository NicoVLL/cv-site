// Stands in for Google's server. The code that comes back from the browser is
// the account itself, so each test decides who is entering.
const realFetch = globalThis.fetch;

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

globalThis.fetch = Object.assign(
  async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init);
    if (request.url !== "https://oauth2.googleapis.com/token") return realFetch(input, init);

    const code = new URLSearchParams(await request.text()).get("code")!;
    const account = JSON.parse(Buffer.from(code, "base64url").toString());
    const now = Math.floor(Date.now() / 1000);
    const claims = { iss: "https://accounts.google.com", aud: "tests", iat: now, exp: now + 3600, ...account };
    return Response.json({
      access_token: "tests",
      token_type: "Bearer",
      expires_in: 3600,
      id_token: `${encode({ alg: "RS256", typ: "JWT" })}.${encode(claims)}.tests`,
    });
  },
  { preconnect: realFetch.preconnect },
);
