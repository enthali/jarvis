# Configuration file for the Sphinx documentation builder.
# Jarvis - VS Code Extension
#
# https://www.sphinx-doc.org/en/master/usage/configuration.html

import os
import sys

# -- Project information -----------------------------------------------------

project = 'Jarvis'
copyright = '2026, Jarvis Contributors'
author = 'Jarvis Contributors'
release = '0.1.0'

# -- General configuration ---------------------------------------------------

extensions = [
    'sphinx.ext.autodoc',
    'sphinx.ext.intersphinx',
    'sphinx.ext.todo',
    'sphinx.ext.graphviz',
    'sphinx_needs',
    'myst_parser',
    'sphinxcontrib.mermaid',
]

html_show_sourcelink = False

templates_path = ['_templates']
exclude_patterns = [
    '_build',
    'Thumbs.db',
    '.DS_Store',
    '.venv',
    'venv',
    'changes/*',
    'releases/*',
]

# -- Options for HTML output -------------------------------------------------

html_theme = 'furo'
html_static_path = ['_static']
html_css_files = ['needs-dark-mode.css', 'mermaid.css']
html_title = 'Jarvis'

# -- Mermaid Configuration ---------------------------------------------------

mermaid_height = 'auto'
mermaid_include_elk = True
mermaid_init_config = {
    'startOnLoad': False,
    'look': 'classic',
    'layout': 'elk',
}

# -- Sphinx-Needs Configuration ----------------------------------------------
# https://sphinx-needs.readthedocs.io/
# The ontology (types, fields, statuses, build options) lives in
# docs/Jarvis Ontology/ontology.toml — the single source for Sphinx and the syspilot skills.
# Implementation: SPEC_REL_SPHINXCOMPAT
# Requirements: REQ_REL_SPHINXCOMPAT

needs_from_toml = "Jarvis Ontology/ontology.toml"

# The extra links of the ontology trigger sphinx-needs' deprecation notice for
# needs_extra_links; the TOML route has no other spelling yet.
suppress_warnings = ["needs.deprecated"]

# -- MyST Parser Configuration -----------------------------------------------
# https://myst-parser.readthedocs.io/

myst_enable_extensions = [
    "colon_fence",
    "deflist",
    "html_image",
]

# -- Intersphinx Configuration -----------------------------------------------

intersphinx_mapping = {
    'python': ('https://docs.python.org/3', None),
}

# -- Todo Extension Configuration --------------------------------------------

todo_include_todos = True
