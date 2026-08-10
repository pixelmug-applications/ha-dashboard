import { createApp } from "vue";
import App from "./App.vue";
import { detectLocale, i18n } from "./i18n.js";
import "../styles.css";

document.documentElement.lang = detectLocale();
createApp(App).use(i18n).mount("#app");
