export const siteConfig = {
  name: "foodli",
  tagline: "Home-cooked food from local cooks, delivered by our own team.",
  description:
    "Order home-cooked meals from several local home cooks in one checkout. Pay by cash on delivery or card, and track every dish to your door.",
  nav: [
    { label: "Kitchens", href: "/search" },
    { label: "Cuisines", href: "/#cuisines" },
    { label: "How it works", href: "/#how" },
    { label: "Become a cook", href: "/become-a-cook" },
  ],
  /** Footer social links. An empty link shows the icon without making it clickable: fill them in when the pages exist. */
  social: {
    facebook: "",
    instagram: "",
    youtube: "",
    x: "",
  },
} as const;
