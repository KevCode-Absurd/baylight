# Baylight

A sample website for a commercial property leasing service in Coimbatore and Trichy. Baylight is a working name.

Live: https://kevcode-absurd.github.io/baylight/

Plain HTML, CSS and JavaScript with [three.js](https://threejs.org), and no build step. The building, floor and fit-outs are modelled in code. The photographs are AI-generated illustrations, and the opening and closing ones are projected on to the 3D model.

On GitHub Pages the form is a preview: nothing typed is saved or sent. To run it with a database:

    node server.mjs

This needs Node 24 and saves enquiries and photos in `data/`, which is never committed.
