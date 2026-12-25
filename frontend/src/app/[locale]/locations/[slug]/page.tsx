import { LandingPage, landingMetadata, landingParams } from "@/components/sections/landing-page";

type Props = { params: Promise<{ locale: string; slug: string }> };

export const generateStaticParams = () => landingParams("CITY");
export const generateMetadata = ({ params }: Props) => landingMetadata(params, "CITY");

export default function CityPage({ params }: Props) {
  return <LandingPage params={params} kind="CITY" />;
}
