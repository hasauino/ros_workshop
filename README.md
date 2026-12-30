# ROS Workshop

Slides, exercises, homework, and code for a one-week, hands-on introduction to ROS, by [Hassan Umari](https://hassan.umari.dev/).

**Read it online: [hassan.umari.dev/ros_workshop](https://hassan.umari.dev/ros_workshop/)**

## About this material

I am the author of this workshop. I wrote the slides, exercises, homework, and code for the Foundations Course, the orientation course at Hochschule Bonn-Rhein-Sieg (H-BRS) university. Its ROS week ran from 23 to 27 September 2019. I added the services, actions, and project sessions for the March 2020 course. I have taught it more than once.

**Original material:** the course repository still has the [original version](https://github.com/a2s-institute/foundations_course/tree/96548c90c127fa6b1dd61288a423f6832180a625/content/ros) and [my commits](https://github.com/a2s-institute/foundations_course/commits/master/content/ros?author=hasauino). This is my own copy, not an official H-BRS repository.

## Sessions

| Session | Slides | Material |
| :-- | :-- | :-- |
| 1. Introduction to ROS | [PDF](01_introduction/presentation/introduction.pdf) | [What is `.bashrc`?](01_introduction/bashrc.md) |
| 2. Nodes, Topics, and Messages | [PDF](02_nodes_topics_messages/presentation/nodes_topics_messages.pdf) | [Practical part](02_nodes_topics_messages/README.md), [exercises](02_nodes_topics_messages/exercises.md), homework on [occupancy grid maps](02_nodes_topics_messages/home_work/occupancy_grid_maps.md): [assignment](02_nodes_topics_messages/home_work/README.md) and [solution](02_nodes_topics_messages/home_work_solution/README.md) |
| 3. Services | [PDF](03_services/presentation/services.pdf) | [Exercises](03_services/README.md) |
| 4. Actions | [PDF](04_actions/presentation/actions.pdf) | [Exercises](04_actions/README.md) |
| 5. Project Preparation | | [Guide](05_project_preparation/README.md), [project 1](05_project_preparation/project_1/README.md), [project 2](05_project_preparation/project_2/README.md) |

The scripts and launch files used in the slides are in each session's `scripts` and `launch` folders.

## Requirements

The material was written for ROS Kinetic on Ubuntu 16.04, and the scripts are Python 2. ROS 1 reached end of life in May 2025. The concepts carry over to ROS 2, but the commands and the Python library are different.

## Building

Rebuild the slide PDFs (needs TeX Live with `latexmk`):

```bash
./build_slides.sh
```

Build the website into `dist/` (needs Node and `poppler`):

```bash
cd site
npm install
npm run build
```

Every push to `main` publishes the website.

## Credits

The exercises on custom messages, services, and actions use [minimal_ros_packages](https://github.com/a2s-institute/minimal_ros_packages). The introduction slides draw on earlier ROS course material. Sources of third-party figures are given on the slides.
