/**
 * Local Username — Distra / Enmity-compatible safe diagnostic build.
 * This build stores the requested local name but intentionally does not patch
 * Discord's user store. It is designed to stop the startup crash loop while
 * the correct display-name render path is identified.
 */
(() => {
  "use strict";

  const NAME = "Local Username";
  const common = globalThis.enmity?.modules?.common;
  const React = common?.React;
  const RN = common?.ReactNative;

  function SettingsPanel(props) {
    if (!React || !RN?.View || !RN?.Text || !RN?.TextInput) return null;

    const h = React.createElement;
    const [value, setValue] = React.useState("");
    const [status, setStatus] = React.useState("");

    React.useEffect(() => {
      try {
        setValue(String(props?.settings?.get?.("username", "") ?? ""));
      } catch (_) {
        setValue("");
      }
    }, []);

    const save = () => {
      const next = String(value ?? "").trim().slice(0, 32);
      try {
        const store = props?.settings;
        if (!store || typeof store.set !== "function") {
          setStatus("Settings storage unavailable");
          return;
        }
        store.set("username", next);
        setValue(next);
        setStatus("Saved. Display override is temporarily paused in this safe build.");
      } catch (error) {
        console.warn("[Local Username] Save failed", error);
        setStatus("Save failed");
      }
    };

    const Button = RN.Pressable || RN.TouchableOpacity;
    return h(RN.View, { style: { padding: 16 } },
      h(RN.Text, { style: { color: "#fff", fontSize: 18, fontWeight: "700", marginBottom: 8 } }, "Local Username"),
      h(RN.Text, { style: { color: "#b9bbbe", marginBottom: 12 } },
        "Your local name is saved on this device. The display override is paused while the startup crash is investigated."
      ),
      h(RN.TextInput, {
        value,
        onChangeText: text => { setValue(text); setStatus(""); },
        placeholder: "Enter a local username",
        placeholderTextColor: "#888",
        maxLength: 32,
        style: { color: "#fff", backgroundColor: "#2b2d31", borderRadius: 8, padding: 12, marginBottom: 12 }
      }),
      Button ? h(Button, {
        onPress: save,
        style: { backgroundColor: "#5865f2", padding: 12, borderRadius: 8, alignItems: "center" }
      }, h(RN.Text, { style: { color: "#fff", fontWeight: "600" } }, "Save")) :
        h(RN.Text, { style: { color: "#faa61a" } }, "Save control unavailable in this client"),
      h(RN.Text, { style: { color: status.startsWith("Saved") ? "#57f287" : "#faa61a", marginTop: 8 } }, status),
      h(RN.Text, { style: { color: "#949ba4", fontSize: 12, marginTop: 8 } },
        "This diagnostic version does not change Discord's rendered username yet."
      )
    );
  }

  const plugin = {
    name: NAME,
    description: "Safely stores a local display-name preference while compatibility is investigated.",
    version: "1.3.0",
    authors: [{ name: "MobilePluginPorts" }],
    onStart() {
      // Intentionally no patches or UserStore calls in this diagnostic build.
      console.log("[Local Username] Safe diagnostic build started; no runtime patches installed.");
    },
    onStop() {
      // No runtime patches to remove.
    },
    getSettingsPanel: SettingsPanel
  };

  try {
    globalThis.enmity?.plugins?.registerPlugin?.(plugin);
  } catch (error) {
    console.warn("[Local Username] Registration failed", error);
  }
})();
