// The one site script (bundled by Astro, loaded once per visit).
import { onPageLoad } from './router.js';
import { initFilters } from './filters.js';
import { initVideos } from './videos.js';

onPageLoad(initFilters);
onPageLoad(initVideos);
