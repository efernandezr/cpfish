// admin.html (Plan 4 spec 4.6): teams, players, questions, settings and the report, for admins only.
import '../styles.css';
import './pages.css';
import { config } from '../../shared/config.js';
import { createApi } from '../net/api.js';
import { mountAdminPage } from './admin-page.js';

mountAdminPage(document.getElementById('page'), { api: createApi({ timeoutMs: config.net.timeoutMs }), config });
