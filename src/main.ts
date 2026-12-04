import { createApp } from "vue";
import App from "./App.vue";
import "./style.css";
import { applyTheme, initialTheme } from "./services/theme";
import { applyLocale, locale } from "./i18n";

applyTheme(initialTheme()); // antes de montar: sin parpadeo
applyLocale(locale.value);

createApp(App).mount("#app");
