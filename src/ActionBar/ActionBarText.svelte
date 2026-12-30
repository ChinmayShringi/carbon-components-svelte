<script>
  /**
   * Text between the buttons, such as a title, a path or a count. It is not a
   * tab stop, and never collapses into the "More" menu. Put the words that
   * matter most in a `<strong>`.
   *
   * @restProps {div}
   * @slot {{}}
   */

  /**
   * Set to `true` so the text takes the room that is left, and ends in an
   * ellipsis when that is too little. To cut a path at its start instead, put
   * it in a `Truncate` with `clamp="front"`.
   */
  export let grow = false;

  /**
   * Specify the least width of a text that grows, or its least height in a
   * vertical bar, as a CSS length.
   */
  export let minWidth = "6rem";

  /** Specify the id of the text. */
  export let id = useId("action-bar-text");

  /**
   * Obtain a reference to the text element.
   * @bindable readonly
   * @type {null | HTMLDivElement}
   */
  export let ref = null;

  import { getContext, onMount } from "svelte";
  import { useId } from "../utils/id-scope.js";
  import { titleWhenTruncated } from "../utils/title-when-truncated.js";

  const bar = getContext("carbon:ActionBar");
  const group = getContext("carbon:ActionBarGroup");

  $: bar?.update(id, { grow, minWidth });

  onMount(() =>
    bar?.register({
      id,
      kind: "item",
      node: ref ?? undefined,
      groupId: group?.id,
      priority: 0,
      pinned: true,
      focusable: false,
      managed: false,
      grow,
    }),
  );
</script>

<div
  bind:this={ref}
  {id}
  {...$$restProps}
  class:bx--action-bar__text={true}
  class:bx--action-bar__text--grow={grow}
  style:--ccs-action-bar-min={grow ? minWidth : undefined}
  use:titleWhenTruncated={{ measure: ".bx--text-truncate--front" }}
>
  <slot />
</div>
