import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";

const githubId = process.env.AUTH_GITHUB_ID ?? "not-configured";
const githubSecret = process.env.AUTH_GITHUB_SECRET ?? "not-configured";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  providers: [GitHub({ clientId: githubId, clientSecret: githubSecret })],
  pages: { signIn: "/signin", error: "/signin" },
  callbacks: {
    async signIn({ profile }) {
      const allowed = process.env.GITHUB_ALLOWED_USER_ID;
      return Boolean(allowed && profile?.id && String(profile.id) === allowed);
    },
    async jwt({ token, profile, account }) {
      if (profile?.id) token.githubId = String(profile.id);
      if (account) token.authenticatedAt = Date.now();
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.githubId = String(token.githubId ?? "");
        session.user.authenticatedAt = Number(token.authenticatedAt ?? 0);
      }
      return session;
    },
  },
});
