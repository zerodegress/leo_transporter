#! /usr/bin/env python
import tf.transformations

def quaternion_from_euler(*args, **keywargs):
    return tf.transformations.quaternion_from_euler(*args, **keywargs)