import "server-only";

/** Tells the (separately deployed) storefront to drop its cached product list. Best-effort: the
 * storefront's own cache life is the fallback if this fails or isn't configured. */
export async function revalidateStorefrontProducts() {
  const base = process.env.STOREFRONT_URL;
  const secret = process.env.REVALIDATE_SECRET;
  if (!base || !secret) return;

  try {
    const res = await fetch(`${base.replace(/\/$/, "")}/api/revalidate`, {
      method: "POST",
      headers: { "x-revalidate-secret": secret },
    });
    if (!res.ok) {
      console.error("Storefront revalidation returned", res.status, await res.text());
    }
  } catch (err) {
    console.error("Failed to revalidate storefront:", err);
  }
}
