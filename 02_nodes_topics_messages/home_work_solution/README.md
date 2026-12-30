# Homework solution

This is the solution for the [homework](../home_work/README.md). The package is named `project_3`.

## Idea

- Subscribe to `/map` and keep the grid data together with its meta information: width, resolution, and origin.
- Turn the clicked point into a cell by subtracting the map origin and dividing by the resolution.
- The data is a flat list stored row by row, so the index of a cell is `y_cell * width + x_cell`.
- Look up the value at that index and publish it as "free", "occupied", or "unknown".

## How to run

- Place this folder in your workspace, build it, then run this launch file:

```bash
roslaunch project_3 all.launch
```

- In Rviz, use the "Publish Point" button to pick a location on the map.

- Check the result on the `/occupancy_result` topic:

```bash
rostopic echo /occupancy_result
```

![Clicking points on the map in Rviz while the terminal prints free, unknown, and occupied](output.gif)
