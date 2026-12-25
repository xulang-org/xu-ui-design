// Generate the verified Styles, Editor, Chart and Frame token contract for XU SDK 0.14.3+ (verified through 0.20.6).
export function nativeTokens(tokens) {
  const rgb = hex => hex.slice(1).match(/../g).slice(0,3).map(part=>parseInt(part,16)).join(',');
  const rgba = hex => hex.slice(1).match(/../g).slice(0,4).map(part=>parseInt(part,16)).join(',');
  const roles=['canvas','surface','elevated','subtle','border','text','muted','brand','brand-hover','brand-pressed','brand-solid','brand-solid-hover','brand-solid-pressed','on-brand-solid','brand-soft','focus','control-border','control-pressed','on-brand','success','success-soft','warning','warning-soft','danger','danger-soft','info','info-soft','chart-1','chart-2','chart-3','chart-4','chart-5','chart-6','chart-7','chart-8'];
  const functions=roles.map(role=>`pub fn ${role.replaceAll('-','_')}(dark bool) draw.Color {
    if dark { << draw.rgb(${rgb(tokens.themes.dark[role])}) }
    << draw.rgb(${rgb(tokens.themes.light[role])})
}`).join('\n');
  const radiusSm = parseFloat(tokens.base['radius-sm']).toFixed(1);
  const radiusMd = parseFloat(tokens.base['radius-md']).toFixed(1);
  const controlMd = parseFloat(tokens.base['control-md']).toFixed(1);
  const space2 = parseFloat(tokens.base['space-2']).toFixed(1);
  const space3 = parseFloat(tokens.base['space-3']).toFixed(1);
  return `@xuui_tokens
// XUUI ${tokens.version}; generated from tokens/tokens.json.
// Regenerate with npm run build; retain this provenance when vendoring.
#ui/chart
#ui/draw
#ui/widgets

${functions}
pub fn overlay(dark bool) draw.Color {
    if dark { << draw.rgba(${rgba(tokens.themes.dark.overlay)}) }
    << draw.rgba(${rgba(tokens.themes.light.overlay)})
}

pub fn shadow_color(dark bool) draw.Color {
    if dark { << draw.rgba(${rgba(tokens.themes.dark['shadow-color'])}) }
    << draw.rgba(${rgba(tokens.themes.light['shadow-color'])})
}

// Mobile baseline layout constants aligned with standard 14-phone.
pub fn phone_ios_target() f64 {
    << ${parseFloat(tokens.base['target-min']).toFixed(1)}
}

pub fn phone_touch_target() f64 {
    << ${parseFloat(tokens.base['control-lg']).toFixed(1)}
}

pub fn phone_touch_gap() f64 {
    << ${space2}
}

pub fn phone_gutter() f64 {
    << ${parseFloat(tokens.base['space-5']).toFixed(1)}
}

pub fn phone_bar_height() f64 {
    << 56.0
}

pub fn phone_nav_height() f64 {
    << 64.0
}

pub fn phone_rail_width() f64 {
    << 76.0
}

pub fn phone_sheet_radius() f64 {
    << 16.0
}

pub fn phone_input_height() f64 {
    << ${parseFloat(tokens.base['control-lg']).toFixed(1)}
}

pub fn phone_refresh_threshold() f64 {
    << 64.0
}

pub fn phone_switch_width() f64 {
    << 44.0
}

pub fn phone_switch_height() f64 {
    << 24.0
}

pub fn phone_slider_thumb() f64 {
    << ${parseFloat(tokens.base['space-6']).toFixed(1)}
}

pub fn phone_progress_height() f64 {
    << 6.0
}

pub fn phone_dialog_radius() f64 {
    << 16.0
}

pub fn chart_palette(dark bool) []draw.Color {
    << [chart_1(dark),chart_2(dark),chart_3(dark),chart_4(dark),chart_5(dark),chart_6(dark),chart_7(dark),chart_8(dark)]
}

pub fn chart_appearance(dark bool) chart.ChartAppearance {
    $appearance := widgets.chart_appearance()
    appearance.palette = chart_palette(dark)
    << appearance
}

pub fn prepare_frame(frame $&draw.Frame, dark bool) int {
    frame.set_bg(canvas(dark)) >>>
    frame.set_color(text(dark)) >>>
    << 0
}

fn apply_palette(control $&widgets.ControlStyle, p &widgets.Palette) int {
    control.palette.normal = p.normal
    control.palette.hovered = p.hovered
    control.palette.pressed = p.pressed
    control.palette.disabled = p.disabled
    control.palette.foreground = p.foreground
    control.palette.muted = p.muted
    control.palette.accent = p.accent
    control.palette.on_accent = p.on_accent
    control.palette.focus = p.focus
    control.palette.border = p.border
    control.palette.invalid = p.invalid
    control.palette.invalid_fill = p.invalid_fill
    control.palette.read_only = p.read_only
    control.palette.selection = p.selection
    control.palette.selection_text = p.selection_text
    control.palette.placeholder = p.placeholder
    << 0
}

// Unified XUUI widget styles for XU SDK 0.14.3+ (button, checkbox, input, text_area, progress, scroll).
pub fn styles(dark bool) widgets.Styles {
    $result := widgets.light_styles()
    if dark { result = widgets.dark_styles() }
    result.background = canvas(dark)
    $p := result.button.palette
    p.normal = elevated(dark)
    p.hovered = subtle(dark)
    p.pressed = control_pressed(dark)
    p.disabled = surface(dark)
    p.foreground = text(dark)
    p.muted = muted(dark)
    p.accent = brand_solid(dark)
    p.on_accent = on_brand_solid(dark)
    p.focus = focus(dark)
    p.border = control_border(dark)
    p.invalid = danger(dark)
    p.invalid_fill = danger_soft(dark)
    p.read_only = subtle(dark)
    p.selection = brand_solid(dark)
    p.selection_text = on_brand_solid(dark)
    p.placeholder = muted(dark)

    apply_palette($&result.button, &p)
    apply_palette($&result.checkbox, &p)
    apply_palette($&result.input, &p)
    apply_palette($&result.text_area, &p)
    apply_palette($&result.progress, &p)
    apply_palette($&result.scroll, &p)

    result.button.radius = ${radiusMd}
    result.button.min_height = ${controlMd}
    result.button.gap = ${space2}
    result.button.border_width = 1.0
    result.button.focus_width = 2.0
    result.button.focus_inset = 0.0

    result.checkbox.radius = ${radiusSm}
    result.checkbox.gap = ${space2}
    result.checkbox.border_width = 1.0
    result.checkbox.focus_width = 2.0
    result.checkbox.focus_inset = 0.0

    result.input.palette.normal = surface(dark)
    result.input.palette.hovered = elevated(dark)
    result.input.radius = ${radiusMd}
    result.input.min_height = ${controlMd}
    result.input.padding.left = ${space3}
    result.input.padding.right = ${space3}
    result.input.padding.top = ${space2}
    result.input.padding.bottom = ${space2}
    result.input.border_width = 1.0
    result.input.focus_width = 2.0
    result.input.focus_inset = 0.0

    result.text_area.palette.normal = surface(dark)
    result.text_area.palette.hovered = elevated(dark)
    result.text_area.radius = ${radiusMd}
    result.text_area.min_height = ${controlMd}
    result.text_area.padding.left = ${space3}
    result.text_area.padding.right = ${space3}
    result.text_area.padding.top = ${space2}
    result.text_area.padding.bottom = ${space2}
    result.text_area.border_width = 1.0
    result.text_area.focus_width = 2.0
    result.text_area.focus_inset = 0.0
    result.text_area.align_y = 0.0

    result.progress.radius = 6.0
    result.progress.min_height = 12.0
    result.progress.focus_width = 2.0
    result.progress.focus_inset = 0.0

    result.scroll.focus_width = 2.0
    result.scroll.focus_inset = 0.0

    $hover := widgets.state_paint(widgets.STATE_HOVERED)
    hover.unless = widgets.STATE_DISABLED | widgets.STATE_INVALID | widgets.STATE_READ_ONLY
    hover.fields = widgets.PAINT_BORDER
    hover.border = brand(dark)
    $focused := widgets.state_paint(widgets.STATE_FOCUSED)
    focused.unless = widgets.STATE_DISABLED | widgets.STATE_INVALID
    focused.fields = widgets.PAINT_BORDER
    focused.border = focus(dark)
    result.button.states = [hover,focused]
    result.input.states = [hover,focused]
    result.text_area.states = [hover,focused]
    << result
}

pub fn dark_styles() widgets.Styles {
    << styles(true)
}

pub fn light_styles() widgets.Styles {
    << styles(false)
}

// Editor appearance preset (retains 16 px non-inherited input font for Writing Desk compatibility).
pub fn editor_styles(dark bool) widgets.Styles {
    $result := styles(dark)
    result.input.font.size = 16.0
    result.input.inherit_font = false
    result.text_area.font.size = 16.0
    result.text_area.inherit_font = false
    result.text_area.align_y = 0.0
    << result
}
`;
}
