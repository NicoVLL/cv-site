import { getAuth } from "@/auth";

// Google sends people back here. It is the only address of Better Auth that the
// Hub publishes: it has many others, and none is needed.
export const GET = (request: Request) => getAuth().handler(request);
