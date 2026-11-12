<script lang="ts">
  // Self-hosted fonts. Barlow Semi Condensed, never Barlow Condensed (its "Ø" is broken).
  import '@fontsource/barlow/400.css';
  import '@fontsource/barlow/500.css';
  import '@fontsource/barlow/600.css';
  import '@fontsource/barlow/700.css';
  import '@fontsource/barlow-semi-condensed/500.css';
  import '@fontsource/barlow-semi-condensed/600.css';
  import '../app.css';

  let { children } = $props();
</script>

{@render children()}
