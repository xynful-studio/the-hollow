import { PortraitScreen } from "@/components/hollow/PortraitScreen";

// Play: Baru's greeting only. The table and its rules are added separately.
export default function PlayScreen() {
  return (
    <PortraitScreen
      portrait={require("../../assets/baru.jpg")}
      portraitLabel="Baru, holding a lantern"
      name="Baru"
      line="“Ah, there you are. Pull up a stool, the cards have been waiting for you.”"
    />
  );
}
