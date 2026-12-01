import { auth } from "@/lib/auth";

// Session validation, refresh and cookie cleanup happen here (cookies are writable in the proxy),
// so Server Components only ever read. Signed-out requests to "/" go to /signed-out.
export default auth.middleware({ loginUrl: "/signed-out" });

export const config = {
  matcher: ["/"],
};
