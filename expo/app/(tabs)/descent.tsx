import { PortraitScreen } from "@/components/hollow/PortraitScreen";

// Descent: Lati's portrait only. No mechanics here yet.
export default function DescentScreen() {
  return <PortraitScreen portrait={require("../../assets/lati.jpg")} portraitLabel="Lati, at the mouth of his tunnel" name="Lati" />;
}
