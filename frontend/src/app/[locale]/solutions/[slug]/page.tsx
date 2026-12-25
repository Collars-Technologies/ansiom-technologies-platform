import { LandingPage, landingMetadata, landingParams } from "@/components/sections/landing-page";

type Props = { params: Promise<{ locale: string; slug: string }> };

export const generateStaticParams = () => landingParams("BUYER_INTENT");
export const generateMetadata = ({ params }: Props) => landingMetadata(params, "BUYER_INTENT");

export default function SolutionPage({ params }: Props) {
  return <LandingPage params={params} kind="BUYER_INTENT" />;
}
