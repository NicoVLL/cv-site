// The CV PDF. pdf/build.ts passes the CV resolved for one language, and the
// labels of the sections, as JSON.
//
// Everything is in one column and in reading order, because applicant tracking
// systems read the text in the order it is written here.
#let language = sys.inputs.language
#let cv = json(bytes(sys.inputs.cv))
#let labels = json(bytes(sys.inputs.labels))

#let quiet = rgb("#565d6d")
#let blue = rgb("#1b3fd0")

#set document(title: cv.person.name + " – CV", author: cv.person.name)
#set page(paper: "us-letter", margin: (x: 1.8cm, top: 1.5cm, bottom: 1.3cm))
#set text(
  font: "Atkinson Hyperlegible Next",
  size: 8.6pt,
  fill: rgb("#15181f"),
  lang: language,
  fallback: false,
  hyphenate: false,
)
#set par(leading: 0.55em, spacing: 0.66em)
#set list(marker: text(fill: quiet)[•], indent: 0pt, body-indent: 0.5em, spacing: 0.6em)

#show link: set text(fill: blue)
#show heading: set text(size: 8.6pt, weight: "bold")
#show heading.where(level: 1): set text(size: 21pt, tracking: -0.02em)
#show heading.where(level: 1): set block(below: 0.5em)
#show heading.where(level: 2): it => block(above: 1.5em, below: 0.75em, width: 100%, {
  line(length: 100%, stroke: 0.6pt + rgb("#15181f"))
  v(-0.1em)
  it.body
})
#show heading.where(level: 3): set text(size: 10pt)
#show heading.where(level: 3): set block(above: 1.1em, below: 0.6em)

#let with-period(body, period, current: false) = [#body #h(1fr) #text(fill: if current { blue } else { quiet }, period)]

#let activity(name, entry) = {
  heading(level: 3, {
    name
    let place = (entry.at("organization", default: none), entry.at("location", default: none))
    let place = place.filter(part => part != none)
    if place.len() > 0 {
      text(size: 8.6pt, weight: "regular", fill: quiet, "  " + place.join(" · "))
    }
  })
  for role in entry.roles {
    par(with-period(role.title, role.period, current: role.current))
  }
  if entry.achievements.len() > 0 {
    list(..entry.achievements)
  }
  if entry.technologies.len() > 0 {
    par(text(fill: quiet, entry.technologies.join(", ")))
  }
}

= #cv.person.name
#text(size: 14pt, tracking: -0.01em, fill: quiet, cv.headline)

#{
  let readable(url) = url.replace(regex("^https?://(www\.)?|/$"), "")
  (
    cv.person.location,
    link("mailto:" + cv.person.email, cv.person.email),
    link("tel:" + cv.person.phone.replace(" ", ""), cv.person.phone),
    ..cv.person.links.map(it => link(it.url, readable(it.url))),
  ).join[ · ]
}

// Otherwise a line could end at the hyphen of "poor-detection", and the
// extracted text would read "poordetection". Not above: it would split the links.
#show regex("\w+(-\w+)+"): box

#v(0.35em)
#cv.summary

== #labels.experience
#for job in cv.jobs { activity(job.company, job) }

#if cv.academicProjects.len() > 0 [
  == #labels.academicProjects
  #for project in cv.academicProjects { activity(project.name, project) }
]

== #labels.education
#for studies in cv.education {
  heading(level: 3, studies.institution)
  par(with-period(studies.degree, studies.period))
}

== #labels.skills
#for group in cv.skills {
  par[#text(weight: "bold", group.name): #group.items.join(", ")]
}

== #labels.languages
#cv.languages.map(it => it.name + ": " + it.level).join(" · ")

#if "interests" in cv [
  == #labels.interests
  #cv.interests
]
