<template>
  <!-- The four-square grid every FILTER rail uses for its "everything" sub-tab
       (ALL AIRCRAFT, ALL SATELLITES, ...), so the choice looks the same in each
       section. Decorative: the rail button carries the name. Colour/size follow
       the rail's other icons via currentColor + 19px. -->
  <svg
    width="19"
    height="19"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect x="3" y="3" width="8" height="8" stroke="currentColor" stroke-width="1.5" />
    <rect x="13" y="3" width="8" height="8" stroke="currentColor" stroke-width="1.5" />
    <rect x="3" y="13" width="8" height="8" stroke="currentColor" stroke-width="1.5" />
    <rect x="13" y="13" width="8" height="8" stroke="currentColor" stroke-width="1.5" />
  </svg>
</template>
