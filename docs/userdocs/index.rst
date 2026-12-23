User Documentation
==================

Overview
--------

User Documentation Needs (type ``doc``) trace each user-facing documentation
surface to the requirements it explains. Each Need carries ``realized_by`` with
the repository-relative path of the Markdown document (which carries no Needs
markup) and ``includes`` naming the ``req`` Needs covered by that surface.

.. toctree::
   :hidden:

   doc_readme
   doc_getting_started
   doc_core
   doc_pim
   doc_recorder
   doc_mcp
   doc_flow
   doc_kanban
   doc_contributing

All User Documentation Needs
----------------------------

.. needlist::
   :types: doc
