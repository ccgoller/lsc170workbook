-- Turn a workbook page into a RevealJS deck: every level-2 section becomes a
-- slide, and sections too long for one slide continue on "(2 of 3)" slides.
-- Used only by scripts/build_slides.py, which marks web-only and slide-only
-- content and annotates the interactive OJS cells before this filter runs.

if not quarto.doc.is_format("revealjs") then
  return {}
end

-- Sizes are estimated in body-text lines; a slide holds BUDGET of them below
-- its title at the 1280x720 size and fonts set in styles/slides.scss.
local BUDGET = 13.2
local SLACK = 0.8 -- a section this close to fitting stays on one slide
local CHARS_PER_LINE = 86
local SMALL_SCALE = 0.8 -- tables and references use a smaller font

local UNWRAP = {
  ["lsc-slide-only"] = true,
  ["lsc-unwrap"] = true,
  ["dlf-box"] = true,
  ["dlf-box-header"] = true,
  ["dlf-species-grid"] = true,
  ["about-author"] = true,
  ["about-copy"] = true,
  ["about-photo"] = true,
}

local function text_len(el)
  local s = pandoc.utils.stringify(el)
  return utf8.len(s) or #s
end

local function wrapped(len, cpl)
  return math.max(1, math.ceil(len / cpl))
end

local function has_class(el, set)
  for _, c in ipairs(el.classes) do
    if set[c] then
      return true
    end
  end
  return false
end

local function has_image(inlines)
  local found = false
  pandoc.walk_inline(pandoc.Span(inlines), {
    Image = function()
      found = true
    end,
  })
  return found
end

local cost

local function cost_all(blocks, cpl)
  local total = 0
  for _, b in ipairs(blocks) do
    total = total + cost(b, cpl)
  end
  return total
end

local function item_cost(item, cpl)
  return cost_all(item, cpl - 4) + 0.2
end

local function table_rows(tbl)
  local rows = {}
  for _, body in ipairs(tbl.bodies) do
    for _, row in ipairs(body.body) do
      table.insert(rows, row)
    end
  end
  return rows
end

-- Browsers size columns by content, so share the width out the same way;
-- a table narrower than the slide does not wrap at all.
local function table_metrics(tbl)
  local widths = {}
  local function measure(row)
    for j, cell in ipairs(row.cells) do
      widths[j] = math.max(widths[j] or 4, text_len(cell.contents))
    end
  end
  for _, row in ipairs(tbl.head.rows) do
    measure(row)
  end
  for _, row in ipairs(table_rows(tbl)) do
    measure(row)
  end
  local total = 0
  for _, w in ipairs(widths) do
    total = total + w
  end
  local cpl = CHARS_PER_LINE / SMALL_SCALE - 3 * #widths
  local function row_cost(row)
    local n = 1
    for j, cell in ipairs(row.cells) do
      local share = math.max(6, cpl * (widths[j] or 4) / math.max(total, cpl))
      n = math.max(n, wrapped(text_len(cell.contents), share))
    end
    return n * SMALL_SCALE + 0.4
  end
  local head = 0.4
  for _, row in ipairs(tbl.head.rows) do
    head = head + row_cost(row)
  end
  return head, row_cost
end

local function ojs_cost(div)
  local kind = div.attributes["kind"]
  local n = tonumber(div.attributes["n"]) or 0
  local prompt = wrapped(tonumber(div.attributes["len"]) or 0, 80)
  if kind == "quiz" then
    return 3.2 + prompt * 1.1 + n * 1.2
  elseif kind == "checklist" then
    return 2.8 + n * 1.2
  elseif kind == "notes" then
    return 4.6 + prompt * 1.1
  end
  return 0
end

cost = function(b, cpl)
  cpl = cpl or CHARS_PER_LINE
  if b.t == "Para" or b.t == "Plain" then
    if has_image(b.content) then
      return 7.5
    end
    return wrapped(text_len(b), cpl) + (b.t == "Para" and 0.5 or 0.1)
  elseif b.t == "Header" then
    return wrapped(text_len(b), cpl * 0.85) * 1.25 + 0.5
  elseif b.t == "BulletList" or b.t == "OrderedList" then
    local total = 0.4
    for _, item in ipairs(b.content) do
      total = total + item_cost(item, cpl)
    end
    return total
  elseif b.t == "Table" then
    local head, row_cost = table_metrics(b)
    local total = head + 0.6
    for _, row in ipairs(table_rows(b)) do
      total = total + row_cost(row)
    end
    return total
  elseif b.t == "Div" then
    if b.classes:includes("lsc-ojs") then
      return ojs_cost(b)
    end
    if b.attributes["__quarto_custom"] then
      -- callout: title bar plus body in the smaller font
      return cost_all(b.content, cpl) * 0.85 + 1.6
    elseif #b.classes > 0 then
      -- styled box such as .create-step: tighter spacing inside, padding around
      return cost_all(b.content, cpl - 4) * 0.72 + 0.7
    end
    return cost_all(b.content, cpl)
  elseif b.t == "CodeBlock" then
    local n = 0
    for line in (b.text .. "\n"):gmatch("([^\n]*)\n") do
      n = n + wrapped(#line, cpl)
    end
    return n * 0.8 + 1.2
  elseif b.t == "BlockQuote" then
    return cost_all(b.content, cpl - 4) + 0.8
  elseif b.t == "RawBlock" then
    return 0
  end
  return wrapped(text_len(b), cpl) + 0.5
end

local function raw_html(b, pattern)
  return b.t == "RawBlock" and b.format:match("html") and b.text:match(pattern)
end

local function only_underscores(b)
  return b.t == "Para" and pandoc.utils.stringify(b):match("^[_%s]+$") ~= nil
end

local function only_images(blocks)
  for _, b in ipairs(blocks) do
    if not ((b.t == "Para" or b.t == "Plain") and has_image(b.content)) then
      return false
    end
  end
  return true
end

-- The cell blueprint widget has no static alternative, but the text of its
-- panels is ordinary workbook content: keep it as a list under the widget's
-- own heading.
local function rescue_panels(widget, out)
  local heading, items = nil, {}
  widget:walk({
    Header = function(h)
      heading = heading or h
    end,
    Div = function(d)
      if d.classes:includes("dlf-anatomy-panel") then
        table.insert(items, d.content)
      end
    end,
  })
  if #items > 0 then
    if heading then
      table.insert(out, pandoc.Header(3, heading.content))
    end
    table.insert(out, pandoc.BulletList(items))
  end
end

-- Expose the content that has to be split across slides: unwrap layout
-- containers, drop web-only widgets and open up <details> blocks. A short
-- hint becomes a sub-heading with its text; a long one (a primer, a table)
-- becomes a section of its own, after which the enclosing section resumes.
local function flatten(blocks, out)
  local i = 1
  while i <= #blocks do
    local b = blocks[i]
    if b.t == "Div" and b.classes:includes("lsc-web-only") then
      -- interactive widget: its static alternative follows in the source
      rescue_panels(b, out)
    elseif b.t == "Div" and has_class(b, UNWRAP) then
      flatten(b.content, out)
    elseif only_underscores(b) or raw_html(b, "^%s*</details") then
      -- blank answer lines from the print layout: dropped
    elseif raw_html(b, "^%s*<details") then
      local summary, inner = pandoc.List(), {}
      local in_summary = false
      i = i + 1
      while i <= #blocks and not raw_html(blocks[i], "^%s*</details") do
        local d = blocks[i]
        if raw_html(d, "^%s*<summary") then
          in_summary = true
        elseif raw_html(d, "^%s*</summary") then
          in_summary = false
        elseif in_summary then
          summary:extend(d.content or {})
        else
          table.insert(inner, d)
        end
        i = i + 1
      end
      inner = flatten(inner, {})
      if cost_all(inner) > BUDGET / 2 then
        table.insert(out, pandoc.Header(2, summary))
        for _, d in ipairs(inner) do
          table.insert(out, d)
        end
        table.insert(out, pandoc.Div({}, pandoc.Attr("", { "lsc-resume" })))
      else
        table.insert(out, pandoc.Header(3, summary))
        for _, d in ipairs(inner) do
          table.insert(out, d)
        end
      end
    else
      table.insert(out, b)
    end
    i = i + 1
  end
  return out
end

local inline_and_box_fixes = {
  -- Pandoc writes a Div that starts with a heading as a nested <section>,
  -- which RevealJS would turn into a hidden vertical slide. An empty first
  -- block keeps boxes such as .create-step as plain <div>s with a real heading.
  Div = function(el)
    if #el.classes > 0 and el.content[1] and el.content[1].t == "Header" then
      el.content:insert(1, pandoc.RawBlock("html", ""))
      return el
    end
    return nil
  end,
  Span = function(el)
    if el.classes:includes("lsc-web-only") then
      return {}
    elseif el.classes:includes("lsc-slide-only") then
      return el.content
    end
    return nil
  end,
}

local function split_list(list, room, cpl)
  local taken, used = 0, 0.4
  for _, item in ipairs(list.content) do
    local c = item_cost(item, cpl)
    if taken > 0 and used + c > room then
      break
    end
    used = used + c
    taken = taken + 1
  end
  if taken >= #list.content then
    return list, nil
  end
  local first, rest = list:clone(), list:clone()
  first.content = pandoc.List({ table.unpack(list.content, 1, taken) })
  rest.content = pandoc.List({ table.unpack(list.content, taken + 1) })
  if list.t == "OrderedList" then
    rest.listAttributes = pandoc.ListAttributes(
      (list.listAttributes.start or 1) + taken,
      list.listAttributes.style,
      list.listAttributes.delimiter
    )
  end
  return first, rest
end

local function split_table(tbl, room)
  local head, row_cost = table_metrics(tbl)
  local rows = table_rows(tbl)
  local taken, used = 0, head + 0.6
  for _, row in ipairs(rows) do
    local c = row_cost(row)
    if taken > 0 and used + c > room then
      break
    end
    used = used + c
    taken = taken + 1
  end
  if taken >= #rows or #tbl.bodies ~= 1 then
    return tbl, nil
  end
  local first, rest = tbl:clone(), tbl:clone()
  first.bodies[1].body = pandoc.List({ table.unpack(rows, 1, taken) })
  rest.bodies[1].body = pandoc.List({ table.unpack(rows, taken + 1) })
  return first, rest
end

local function split_refs(div, room)
  local cpl = CHARS_PER_LINE / SMALL_SCALE
  local taken, used = 0, 0
  for _, entry in ipairs(div.content) do
    local c = wrapped(text_len(entry), cpl) * SMALL_SCALE * 1.2 + 0.45
    if taken > 0 and used + c > room then
      break
    end
    used = used + c
    taken = taken + 1
  end
  if taken >= #div.content then
    return div, nil
  end
  local first, rest = div:clone(), div:clone()
  first.content = pandoc.List({ table.unpack(div.content, 1, taken) })
  rest.content = pandoc.List({ table.unpack(div.content, taken + 1) })
  rest.identifier = ""
  return first, rest
end

local function split_block(b, room)
  if b.t == "BulletList" or b.t == "OrderedList" then
    return split_list(b, room, CHARS_PER_LINE)
  elseif b.t == "Table" then
    return split_table(b, room)
  elseif b.t == "Div" and b.classes:includes("references") then
    return split_refs(b, room)
  end
  return b, nil
end

local function block_cost(b)
  if b.t == "Div" and b.classes:includes("references") then
    local total = 0
    for _, entry in ipairs(b.content) do
      total = total + wrapped(text_len(entry), CHARS_PER_LINE / SMALL_SCALE) * SMALL_SCALE * 1.2 + 0.45
    end
    return total
  end
  return cost(b)
end

-- Pack one section's blocks into as many slides as it needs. A sub-heading
-- and the content under it stay together whenever they fit on one slide.
local function paginate(blocks, title)
  -- a title that wraps leaves less room below it
  local BUDGET = BUDGET - (wrapped(text_len(title) + 9, 52) - 1) * 1.7
  local function is_list(b)
    return b ~= nil and (b.t == "BulletList" or b.t == "OrderedList")
  end
  -- a sub-heading, or a paragraph that introduces a list, belongs with what follows
  local function leads(b, next_block)
    return b.t == "Header" or (b.t == "Para" and is_list(next_block))
  end

  local groups, section_total = {}, 0
  for k, b in ipairs(blocks) do
    local previous = blocks[k - 1]
    local starts = b.t == "Header" or (leads(b, blocks[k + 1]) and not (previous and previous.t == "Header"))
    if starts or #groups == 0 then
      table.insert(groups, {})
    end
    table.insert(groups[#groups], b)
    section_total = section_total + block_cost(b)
  end
  if section_total <= BUDGET + SLACK then
    return #blocks > 0 and { blocks } or {}
  end

  local slides, current, used = {}, {}, 0
  local function flush()
    if #current > 0 then
      table.insert(slides, current)
    end
    current, used = {}, 0
  end
  local function add(b, c)
    table.insert(current, b)
    used = used + c
  end

  for _, group in ipairs(groups) do
    local total = 0
    for _, b in ipairs(group) do
      total = total + block_cost(b)
    end
    if used + total <= BUDGET then
      for _, b in ipairs(group) do
        add(b, block_cost(b))
      end
    else
      if total <= BUDGET and used > 0 then
        flush()
      end
      for k, b in ipairs(group) do
        local c = block_cost(b)
        if group[k + 1] and leads(b, group[k + 1]) then
          -- never leave a sub-heading or list introduction alone at the bottom of a slide
          local first = split_block(group[k + 1], BUDGET - used - c)
          if used > 0 and used + c + block_cost(first) > BUDGET then
            flush()
          end
          add(b, c)
        else
          local piece = b
          while piece do
            local first, rest = split_block(piece, BUDGET - used)
            local fc = block_cost(first)
            if used > 0 and used + fc > BUDGET then
              flush()
            else
              add(first, fc)
              piece = rest
              if rest then
                flush()
              end
            end
          end
        end
      end
    end
  end
  flush()
  return slides
end

-- A continuation slide can start below the sub-heading that introduced its
-- content, so renumber sub-headings per slide: first level 3, no skipped levels.
local function level_headings(blocks)
  local open = {}
  return pandoc.Div(blocks):walk({
    Header = function(h)
      while #open > 0 and open[#open].from >= h.level do
        table.remove(open)
      end
      local level = (#open > 0 and open[#open].to or 2) + 1
      table.insert(open, { from = h.level, to = level })
      h.level = level
      return h
    end,
  }).content
end

local function emit(out, title, slides, lead)
  for i, blocks in ipairs(slides) do
    blocks = level_headings(blocks)
    local header = title:clone()
    if #slides > 1 then
      header.content:insert(pandoc.Str(" (" .. i .. " of " .. #slides .. ")"))
      if i > 1 then
        header.identifier = header.identifier ~= "" and (header.identifier .. "-" .. i) or ""
      end
    end
    table.insert(out, header)
    if i == 1 and lead then
      for _, b in ipairs(lead) do
        table.insert(out, b)
      end
    end
    for _, b in ipairs(blocks) do
      table.insert(out, b)
    end
  end
end

function Pandoc(doc)
  doc = pandoc.utils.citeproc(doc)

  local sections, tail, setup = {}, {}, {}
  local refs = nil
  for _, b in ipairs(flatten(doc.blocks, {})) do
    local is_div = b.t == "Div"
    if is_div and b.identifier == "refs" then
      refs = b
    elseif is_div and (b.classes:includes("quarto-auto-generated-content") or b.classes:includes("hidden")) then
      table.insert(tail, b)
    elseif is_div and b.classes:includes("lsc-ojs") and b.attributes["kind"] == "import" then
      table.insert(setup, b)
    elseif is_div and b.classes:includes("lsc-resume") then
      -- a long <details> block has ended: later content belongs to the section before it
      local before = sections[#sections - 1]
      if before then
        local title = before.title:clone()
        title.content:insert(pandoc.Str(" (continued)"))
        title.identifier = title.identifier ~= "" and (title.identifier .. "-continued") or ""
        table.insert(sections, { title = title, blocks = {} })
      end
    elseif b.t == "Header" and (b.level <= 2 or b.classes:includes("takeaways")) then
      b.level = 2
      b.classes = b.classes:filter(function(c) return c ~= "takeaways" end)
      local lead = sections[#sections]
      if lead and lead.auto and only_images(lead.blocks) then
        -- a page that opens with just a picture: show it under the first heading
        sections[#sections] = { title = b, blocks = lead.blocks }
      else
        table.insert(sections, { title = b, blocks = {} })
      end
    elseif is_div and b.classes:includes("takeaways") and b.content[1] and b.content[1].t == "Header" then
      -- the key takeaways close the deck on a slide of their own
      local title = b.content:remove(1)
      title.level = 2
      table.insert(sections, { title = title, blocks = { b } })
    else
      if #sections == 0 then
        table.insert(sections, { title = pandoc.Header(2, "Overview", pandoc.Attr("overview")), blocks = {}, auto = true })
      end
      table.insert(sections[#sections].blocks, b)
    end
  end
  if refs and #refs.content > 0 then
    table.insert(sections, { title = pandoc.Header(2, "References", pandoc.Attr("references")), blocks = { refs } })
  end

  local out = {}
  for _, section in ipairs(sections) do
    local slides = paginate(section.blocks, section.title)
    emit(out, section.title, slides, setup)
    if #slides > 0 then
      setup = nil
    end
  end
  for _, b in ipairs(tail) do
    table.insert(out, b)
  end
  doc.blocks = out
  return doc:walk(inline_and_box_fixes)
end
