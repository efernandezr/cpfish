// team.html (Plan 4 spec 4.3): the roster for every member, the captain's tools.
import '../styles.css';
import './pages.css';
import { config } from '../../shared/config.js';
import { createApi } from '../net/api.js';
import { mountTeamPage } from './team-page.js';
import { language } from '../ui/lang/index.js';

document.documentElement.lang = language;

mountTeamPage(document.getElementById('page'), { api: createApi({ timeoutMs: config.net.timeoutMs }), config });
