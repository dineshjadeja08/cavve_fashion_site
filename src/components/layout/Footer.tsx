import { Link } from "@tanstack/react-router";

export function Footer() {
  return (
    <footer className="mt-24 border-t border-border bg-secondary/40">
      <div className="container-x grid gap-10 py-16 md:grid-cols-4">
        <div>
          <div className="font-display text-2xl tracking-[0.2em]">CAVVE</div>
          <p className="mt-3 max-w-xs text-sm text-muted-foreground">Refined essentials, considered design — for the modern wardrobe.</p>
        </div>
        <FooterCol title="Shop" links={[
          { to: "/shop", label: "All" },
          { to: "/collections", label: "Collections" },
          { to: "/shop", label: "New Arrivals" },
        ]} />
        <FooterCol title="Help" links={[
          { to: "/account", label: "My Account" },
          { to: "/cart", label: "Cart" },
          { to: "/wishlist", label: "Wishlist" },
        ]} />
        <div>
          <h4 className="text-xs uppercase tracking-[0.18em]">Newsletter</h4>
          <form className="mt-4 flex border-b border-foreground/40" onSubmit={(e) => e.preventDefault()}>
            <input type="email" placeholder="Your email" className="flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground" />
            <button className="text-xs uppercase tracking-[0.18em]">Subscribe</button>
          </form>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="container-x flex flex-col items-center justify-between gap-2 py-6 text-xs text-muted-foreground md:flex-row">
          <span>© {new Date().getFullYear()} CAVVE. All rights reserved.</span>
          <span className="tracking-wider">Crafted with intent.</span>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return (
    <div>
      <h4 className="text-xs uppercase tracking-[0.18em]">{title}</h4>
      <ul className="mt-4 space-y-2">
        {links.map((l) => (
          <li key={l.label}><Link to={l.to} className="text-sm text-muted-foreground hover:text-foreground">{l.label}</Link></li>
        ))}
      </ul>
    </div>
  );
}
