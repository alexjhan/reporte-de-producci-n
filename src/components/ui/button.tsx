import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[6px] text-sm font-medium ring-offset-background transition-colors duration-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Estilo de botones de GitHub (Primer)
        default:
          "border border-black/10 bg-primary text-primary-foreground shadow-[0_1px_0_rgba(31,35,40,0.1)] hover:bg-[#1c8139]",
        destructive: "border border-black/10 bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:
          "border border-border bg-secondary text-foreground shadow-[0_1px_0_rgba(31,35,40,0.04)] hover:bg-[#eff2f5] hover:border-[#d1d9e0]",
        secondary: "bg-secondary text-secondary-foreground hover:bg-accent",
        ghost: "text-foreground hover:bg-accent",
        link: "text-enlace underline-offset-4 hover:underline",
        hero: "border border-black/10 bg-primary text-primary-foreground hover:bg-primary/90",
        "hero-outline": "border border-border bg-secondary text-foreground hover:bg-accent",
      },
      size: {
        default: "h-9 px-4 py-1.5",
        sm: "h-8 rounded-md px-3 text-[13px]",
        lg: "h-10 rounded-md px-6",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
