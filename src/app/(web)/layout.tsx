import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import FloatingSell from "@/components/FloatingSell";

export default function WebLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteNav />
      <main className="lux">{children}</main>
      <FloatingSell />
      <SiteFooter />
    </>
  );
}
