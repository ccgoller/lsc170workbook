-- Convert OJS interactive calls and <details>/<summary> hints into clean
-- printable blocks for non-HTML outputs (PDF/Typst, LaTeX, EPUB).
-- HTML output is left completely untouched; slide decks (RevealJS) only use
-- the math-to-text conversion at the end of this file.

local is_slides = quarto.doc.is_format("revealjs")
if quarto.doc.is_format("html") and not is_slides then
  return {}
end

local function trim(s)
  return (s:gsub("^%s+", ""):gsub("%s+$", ""))
end

local function decode_args(arg_str)
  local ok, parsed = pcall(quarto.json.decode, "[" .. arg_str .. "]")
  if ok and type(parsed) == "table" then
    return parsed
  end
  return nil
end

local function strip_comments(text)
  local lines = {}
  for line in (text .. "\n"):gmatch("([^\r\n]*)\r?\n") do
    if not line:match("^%s*//") then
      table.insert(lines, line)
    end
  end
  return trim(table.concat(lines, "\n"))
end

-- Roboto has no U+2610 glyph, so draw the empty checkbox instead of relying
-- on whichever fallback font the build machine happens to have.
local function checkbox()
  if quarto.doc.is_format("typst") then
    return pandoc.RawInline("typst", '#box(width: 0.7em, height: 0.7em, stroke: 0.7pt + rgb("#24272B"))')
  elseif quarto.doc.is_format("latex") then
    return pandoc.RawInline("latex", "{\\setlength{\\fboxsep}{0pt}\\fbox{\\rule{0pt}{0.62em}\\hspace{0.62em}}}")
  end
  return pandoc.Str("☐")
end

function Str(el)
  if el.text == "☐" then
    return checkbox()
  end
  return nil
end

function CodeBlock(el)
  if not (el.classes:includes("ojs") or el.classes:includes("{ojs}")) then
    return nil
  end

  local body = strip_comments(el.text)
  if body == "" or body:match("^import%s+") then
    return {}
  end

  local fn, arg_str = body:match("^([%w_]+)%s*%((.*)%)$")
  if not fn then
    return nil
  end

  local args = decode_args(arg_str)
  if not args then
    return nil
  end

  if fn == "checklist" and type(args[2]) == "table" then
    local items = {}
    for _, item in ipairs(args[2]) do
      table.insert(items, { pandoc.Plain({ checkbox(), pandoc.Space(), pandoc.Str(tostring(item)) }) })
    end
    return pandoc.BulletList(items)
  end

  if fn == "notes" and args[2] ~= nil then
    local prompt = tostring(args[2])
    local line = pandoc.Str(string.rep("_", 78))
    return {
      pandoc.Para({ pandoc.Strong({ pandoc.Str("Reflection / Notes:") }), pandoc.Space(), pandoc.Str(prompt) }),
      pandoc.Para({ pandoc.Emph({ pandoc.Str("Write your notes below (or use the interactive web workbook to save automatically):") }) }),
      pandoc.Para({ line }),
      pandoc.Para({ line }),
      pandoc.Para({ line }),
    }
  end

  if fn == "quiz" and args[2] ~= nil and type(args[3]) == "table" then
    local question = tostring(args[2])
    local items = {}
    for _, opt in ipairs(args[3]) do
      table.insert(items, { pandoc.Plain({ pandoc.Str(tostring(opt)) }) })
    end
    return {
      pandoc.Para({ pandoc.Strong({ pandoc.Str("Knowledge check:") }), pandoc.Space(), pandoc.Str(question) }),
      pandoc.OrderedList(items, pandoc.ListAttributes(1, pandoc.UpperAlpha, pandoc.Period)),
    }
  end

  return nil
end

function RawBlock(el)
  if not el.format:match("html") then
    return nil
  end
  local txt = el.text
  if txt:match("^%s*</?details[^>]*>%s*$") then
    return {}
  end
  local summary = txt:match("<summary[^>]*>(.-)</summary>")
  if summary then
    summary = summary:gsub("&amp;", "&"):gsub("<[^>]+>", "")
    summary = trim(summary)
    return pandoc.Para({ pandoc.Strong({ pandoc.Str(summary) }) })
  end
  return nil
end

function RawInline(el)
  if not el.format:match("html") then
    return nil
  end
  local txt = el.text
  if txt:match("^%s*</details>%s*$") or txt:match("^%s*</summary>%s*$") then
    return {}
  end
  local summary = txt:match("<details[^>]*>%s*<summary[^>]*>(.-)</summary>")
  if summary then
    summary = summary:gsub("&amp;", "&"):gsub("<[^>]+>", "")
    summary = trim(summary)
    return pandoc.Strong({ pandoc.Str(summary) })
  end
  if txt:match("^%s*<details[^>]*>%s*$") or txt:match("^%s*<summary[^>]*>%s*$") then
    return {}
  end
  return nil
end

-- The slide decks are only published on the web, so point the links on the
-- Slides page at the live site in PDF and EPUB.
function Link(el)
  if el.target:match("^slides/[%w-]+%.html") then
    el.target = "https://ccgoller.github.io/lsc170workbook/" .. el.target
    return el
  end
  return nil
end

-- Quarto does not forward `fig-alt` to LaTeX for uncaptioned images, so tagged
-- PDFs would announce the file name instead. Pandoc reads `alt` directly.
function Image(el)
  if not quarto.doc.is_format("latex") then
    return nil
  end
  local alt = el.attributes["fig-alt"]
  if alt and alt ~= "" and not el.attributes["alt"] then
    el.attributes["alt"] = alt
    return el
  end
  return nil
end

-- Typst sets math in a serif math font and gives equations no alt text (a
-- PDF/UA failure), and slides would need MathJax from a CDN. The workbook
-- only uses math for chemical and strain notation such as
-- $\text{Au}^{3+}$, so turn those into ordinary text.
local math_symbols = { beta = "β", Delta = "Δ", rightarrow = " → " }

local function math_to_inlines(src)
  local out = {}
  local pos = 1
  local function group()
    local body = src:match("^%b{}", pos)
    if not body then
      return nil
    end
    pos = pos + #body
    return body:sub(2, -2)
  end
  while pos <= #src do
    local rest = src:sub(pos)
    local name = rest:match("^\\(%a+)")
    local run
    if rest:match("^%s") then
      pos = pos + 1
    elseif name == "text" then
      pos = pos + 5
      local body = group()
      if not body or body:find("[\\{}$^_]") then
        return nil
      end
      table.insert(out, pandoc.Str(body))
    elseif name then
      if not math_symbols[name] then
        return nil
      end
      pos = pos + 1 + #name
      table.insert(out, pandoc.Str(math_symbols[name]))
    elseif rest:match("^%^") then
      pos = pos + 1
      local body = group()
      if not body then
        body = src:match("^[%w+-]", pos)
        if not body then
          return nil
        end
        pos = pos + 1
      end
      local inner = math_to_inlines(body)
      if not inner then
        return nil
      end
      for i, inl in ipairs(inner) do
        if inl.t == "Emph" then
          inner[i] = pandoc.Str(pandoc.utils.stringify(inl))
        end
      end
      table.insert(out, pandoc.Superscript(inner))
    else
      run = rest:match("^%a+")
      if run then
        table.insert(out, pandoc.Emph({ pandoc.Str(run) }))
      else
        run = rest:match("^[%d+-]+")
        if not run then
          return nil
        end
        table.insert(out, pandoc.Str((run:gsub("-", "−"))))
      end
      pos = pos + #run
    end
  end
  return out
end

function Math(el)
  if el.mathtype ~= "InlineMath" or not (is_slides or quarto.doc.is_format("typst")) then
    return nil
  end
  return math_to_inlines(el.text)
end

if is_slides then
  return { { Math = Math } }
end
